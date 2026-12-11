#!/usr/bin/env python3
"""Unit tests for the rules in build_guide_data.py.

Run:  python3 -I research/test_build_guide_data.py
(also run by `npm run test`, through src/lib/guide/build-script.test.ts)
"""
import os
import sys
import unittest

sys.dont_write_bytecode = True
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import build_guide_data as b  # noqa: E402


class CapParsing(unittest.TestCase):
    def test_axis_group_cap(self):
        terms, err = b.parse_cap("30,000 EDGE Miles a year (Group A)")
        self.assertIsNone(err)
        self.assertEqual(terms, [{"amount": 30000, "unit": "EDGE Miles", "counts": "card_points", "period": "year",
                                  "per": "customer ID, calendar year", "shared": True,
                                  "shared_with": "all Group A partners", "group": "A"}])

    def test_axis_cap_with_miles_and_more_limit(self):
        terms, err = b.parse_cap("12,00,000 EDGE Reward Points a year (Group B); Miles & More max 2,00,000 miles a year")
        self.assertIsNone(err)
        self.assertEqual([(t["amount"], t["counts"], t["group"]) for t in terms],
                         [(1200000, "card_points", "B"), (200000, "programme_units", None)])

    def test_monthly_and_shared_hdfc_caps(self):
        terms, _ = b.parse_cap("1,50,000 points a month, shared with SmartBuy flights and hotels")
        self.assertEqual((terms[0]["amount"], terms[0]["period"], terms[0]["shared"]), (150000, "month", True))
        self.assertIn("flight and hotel bookings", terms[0]["shared_with"])
        terms, _ = b.parse_cap("50,000 points a month on SmartBuy miles transfers")
        self.assertEqual((terms[0]["amount"], terms[0]["period"], terms[0]["shared"]), (50000, "month", True))

    def test_kotak_and_amex(self):
        terms, _ = b.parse_cap("1,00,000 Air Miles a calendar year per card account")
        self.assertEqual((terms[0]["amount"], terms[0]["period"]), (100000, "year"))
        terms, _ = b.parse_cap("900,000 points per transaction")
        self.assertEqual((terms[0]["amount"], terms[0]["period"]), (900000, "transaction"))
        terms, _ = b.parse_cap("900,000 points per transaction or calendar year")
        self.assertEqual(terms[0]["period"], "transaction_or_year")

    def test_none_and_no_maximum(self):
        self.assertEqual(b.parse_cap(None), (None, None))
        self.assertEqual(b.parse_cap("No maximum"), ([], None))

    def test_numeric_cap_without_a_rule_fails(self):
        terms, err = b.parse_cap("25,000 points a week")
        self.assertIsNone(terms)
        self.assertIn("no rule parses it", err)
        # One parsed segment does not excuse an unparsed one.
        terms, err = b.parse_cap("30,000 EDGE Miles a year (Group A); 5,000 a day")
        self.assertIsNotNone(err)

    def test_wording_without_numbers_is_left_as_text(self):
        self.assertEqual(b.parse_cap("Issuer limit may apply"), (None, None))


class ReaderText(unittest.TestCase):
    def test_process_words_are_caught(self):
        for text in ["Cap (research note): 30,000", "About the source: per round one", "Our agent found this",
                     "See CURATION_NOTES.md", "slug is new", "Brand new: check again before publishing.",
                     "came from a search summary", "Merged reported evidence", "Marked official_partial"]:
            self.assertIsNotNone(b.process_word(text), text)

    def test_plain_reader_text_passes(self):
        for text in ["Partner Group A in Axis's terms.", "Only one source reports this.",
                     "Treat as evidence the partnership existed, not as current terms.", None]:
            self.assertIsNone(b.process_word(text), text)

    def test_details_labels_and_source_notes_read_plainly(self):
        parts = b.details_for({"conditions": "Group A partner.", "cap": "Group A cap: 30,000 per year",
                               "source_notes": "One-author blog."}, {"cap": "30,000 a year"}, "PointsMath")
        joined = " ".join(parts)
        self.assertIn("Cap, in the source's words: Group A cap: 30,000 per year.", joined)
        self.assertIn("About PointsMath: One-author blog.", joined)
        self.assertIsNone(b.process_word(joined))

    def test_merged_notes_drop_repeated_sentences(self):
        already = ["Group B partner. Transfers are final."]
        self.assertEqual(b.new_sentences(["Group B partner. Offer has no end date."], already), ["Offer has no end date."])
        self.assertEqual(b.new_sentences(["Transfers are final."], already), [])

    def test_built_data_has_no_process_words(self):
        research, quotes, banks, programs, dropped, errors = b.build()
        b.apply_conflicts(banks, quotes, errors)
        b.add_axis_groups(banks, errors)
        b.add_announced_changes(banks, errors)
        b.add_cap_terms(banks, errors)
        errors = b.validate(research, quotes, banks, programs, dropped, errors)
        self.assertEqual([e for e in errors if "internal note" in e], [])
        self.assertEqual(errors, [])


def _built():
    research, quotes, banks, programs, dropped, errors = b.build()
    b.apply_conflicts(banks, quotes, errors)
    b.add_axis_groups(banks, errors)
    b.add_announced_changes(banks, errors)
    b.add_cap_terms(banks, errors)
    return banks, errors


class Conflicts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.banks, cls.errors = _built()

    def rows(self, bank, prog, card):
        return [r for r in self.banks[bank]["transfers"] if r["program_slug"] == prog and card in r["card_slugs"]]

    def test_hdfc_marriott_rows_are_disputed_with_both_sides(self):
        for card in ("hdfc-infinia", "hdfc-diners-club-black", "hdfc-diners-club-black-metal", "hdfc-regalia-gold", "hdfc-bizpower"):
            (r,) = self.rows("hdfc", "marriott-bonvoy", card)
            self.assertEqual(r["confidence"], "disputed")
            self.assertIn("PickMyCard", r["conditions"])
            self.assertIn("own transfer", r["conditions"])
            labels = [s["label"] for s in r["dispute"]["sides"]]
            self.assertEqual(labels, ["A direct route was reported", "No direct route"])
            # The number the tracker gave is kept in the data (never shown for this tier).
            self.assertIsNotNone(r["ratio_points"])

    def test_kotak_air_plus_gets_a_disputed_air_india_row_without_a_ratio(self):
        (r,) = self.rows("kotak", "air-india-maharaja-club", "kotak-air-plus")
        self.assertEqual(r["card_slugs"], ["kotak-air-plus"])
        self.assertEqual(r["confidence"], "disputed")
        self.assertIsNone(r["ratio_points"])
        self.assertIn("does not list Air India", r["conditions"])
        self.assertIn("Book1A", r["conditions"])
        sides = r["dispute"]["sides"]
        self.assertEqual(sides[0]["claims"][0]["source_name"], "Kotak Mahindra Bank")

    def test_atlas_accor_keeps_axis_rate_and_notes_accor_page(self):
        (r,) = self.rows("axis", "all-accor", "axis-atlas")
        self.assertEqual((r["confidence"], r["ratio_points"], r["ratio_miles"]), ("official", 2, 1))
        self.assertTrue(r["conditions"].startswith("Group A partner."))
        self.assertIn("Accor's own Axis partner page still shows 1:2", r["conditions"])

    def test_sbi_miles_rows_note_the_tracker_minimum(self):
        rows = [r for r in self.banks["sbi-card"]["transfers"] if "sbi-card-miles" in r["card_slugs"]]
        self.assertTrue(rows)
        for r in rows:
            self.assertIn("1,000 minimum", r["conditions"])
            self.assertTrue(r["min_transfer"].startswith("2,000"))

    def test_atlas_status_is_reported_with_sources_and_axis_side(self):
        atlas = next(c for c in self.banks["axis"]["cards"] if c["slug"] == "axis-atlas")
        st = atlas["status"]
        self.assertEqual(st["confidence"], "reported")
        self.assertEqual(st["text"], "Reported closed to new applicants (CardExpress, CardInsider and Live From A Lounge, "
                                     "Dec 2026); Axis has not said so on the pages we read.")
        self.assertEqual([s["label"] for s in st["sources"]], ["Reported closed to new applicants", "Axis"])
        others = [c for c in self.banks["axis"]["cards"] if c["slug"] != "axis-atlas"]
        self.assertFalse(any(c.get("status") for c in others))

    def test_no_errors(self):
        self.assertEqual(self.errors, [])

    def test_claims_are_checked(self):
        errs = []
        b.check_claims({"id": "x", "sides": [{"label": "a", "claims": [
            {"source_name": "S", "url": "http://x", "date": "2026", "date_is": "maybe", "quote": " ".join(["w"] * 31)}]}]}, errs)
        text = " ".join(errs)
        for part in ("https", "YYYY-MM-DD", "date_is", "longer than 30 words"):
            self.assertIn(part, text)


class MinimumParsing(unittest.TestCase):
    def test_plain_minimums(self):
        self.assertEqual(b.parse_min("500 EDGE Miles")[0]["points"], 500)
        self.assertEqual(b.parse_min("1,000 Air Miles per transfer")[0]["points"], 1000)
        self.assertEqual(b.parse_min(None), (None, None))

    def test_multiples(self):
        m, err = b.parse_min("2,000 Travel Credits, in multiples of 2,000")
        self.assertIsNone(err)
        self.assertEqual((m["points"], m["multiple_of"]), (2000, 2000))
        m, _ = b.parse_min("800 points, in multiples of 400")
        self.assertEqual((m["points"], m["multiple_of"]), (800, 400))

    def test_programme_minimum(self):
        m, _ = b.parse_min("300 EDGE Reward Points; at least 3,000 Miles & More miles per transfer")
        self.assertEqual((m["points"], m["programme_units"]), (300, 3000))

    def test_disagreement_keeps_the_higher_figure(self):
        m, _ = b.parse_min("100 or 300 points; trackers disagree")
        self.assertEqual((m["points"], m["uncertain"]), (300, True))

    def test_unparsed_number_fails(self):
        m, err = b.parse_min("5 lakh points a fortnight")
        self.assertIsNone(m)
        self.assertIn("no rule parses it", err)


class ClientBundle(unittest.TestCase):
    def test_availability(self):
        self.assertEqual(b.card_availability({"status": {"short": "reported closed to new applicants", "confidence": "reported"}}),
                         ("closed", "reported"))
        self.assertEqual(b.card_availability({"notes": "Not open to new applicants. Card page: 1.0 airmile per point."}), ("closed", "confirmed"))
        self.assertEqual(b.card_availability({"notes": "Invite only. Something else."}), ("invitation", "confirmed"))
        self.assertEqual(b.card_availability({"notes": "Shares its ratio column with Axis Reserve."}), ("open", "confirmed"))

    def test_tiers(self):
        self.assertEqual(b.client_tier({"confidence": "official", "ratio_points": 1, "ratio_miles": 2}), "confirmed")
        self.assertEqual(b.client_tier({"confidence": "official", "stale": True, "ratio_points": 1, "ratio_miles": 2}), "reported")
        self.assertEqual(b.client_tier({"confidence": "official_partial", "ratio_points": 1, "ratio_miles": 2}), "reported")
        self.assertEqual(b.client_tier({"confidence": "reported", "ratio_points": 1, "ratio_miles": 2}), "reported")
        self.assertEqual(b.client_tier({"confidence": "disputed", "ratio_points": 1, "ratio_miles": 2}), "unconfirmed")
        self.assertEqual(b.client_tier({"confidence": "reported", "ratio_points": None, "ratio_miles": None}), "unconfirmed")

    def test_banned_words(self):
        self.assertTrue(b.CLIENT_BANNED.search("A few hours, per PointsMath"))
        self.assertTrue(b.CLIENT_BANNED.search("see https://example.com"))
        self.assertFalse(b.CLIENT_BANNED.search("Up to 1 working day"))
        self.assertEqual(b._client_text("A few hours to about 4 days, per trackers"), "A few hours to about 4 days")


cf = b._card_facts_module()


def _card(**over):
    src = {"source_name": "Bank page", "source_url": "https://bank.example/card", "source_quote": "x", "source_date": "2026-12-11"}
    card = {
        "slug": "hdfc-infinia",
        "fees": {"joining": {"amount": 12500, "plus_gst": True}, "annual": {"amount": 12500, "plus_gst": True},
                 "waiver": {"spend": 1000000, "period": "year", "text": "w"}, "confidence": "official", **src},
        "earn": {"points_name": "Reward Points", "base": {"points": 5, "per_rupees": 150, "text": "5 per 150"},
                 "accelerated": [], "excluded": [], "earn_caps": None, "redemption": [], "confidence": "official", **src},
        "milestones": [], "eligibility": None, "perks": None, "notes": "holders must spend Rs 18 lakh a year",
    }
    card.update(over)
    return card


class CardFacts(unittest.TestCase):
    def errors_for(self, card):
        errors = []
        cf.validate_card(card, {"hdfc-infinia": "hdfc"}, errors)
        return errors

    def test_valid_card_passes(self):
        self.assertEqual(self.errors_for(_card()), [])

    def test_unknown_slug_fails(self):
        self.assertTrue(any("unknown card slug" in e for e in self.errors_for(_card(slug="hdfc-nope"))))

    def test_block_without_source_fails(self):
        card = _card()
        del card["fees"]["source_url"]
        self.assertTrue(any("no source_url" in e for e in self.errors_for(card)))

    def test_unconfirmed_block_needs_no_quote(self):
        card = _card()
        card["earn"].update({"confidence": "unconfirmed", "base": {"points": None, "per_rupees": None, "text": "?"}})
        del card["earn"]["source_quote"]
        self.assertEqual(self.errors_for(card), [])

    def test_non_integer_amount_fails(self):
        card = _card()
        card["fees"]["annual"]["amount"] = 12500.5
        self.assertTrue(any("whole number" in e for e in self.errors_for(card)))

    def test_earn_rate_without_per_rupees_fails(self):
        card = _card()
        card["earn"]["base"] = {"points": 5, "per_rupees": None, "text": "5"}
        self.assertTrue(any("no per_rupees" in e for e in self.errors_for(card)))

    def test_unknown_milestone_period_fails(self):
        card = _card(milestones=[{"spend": 100000, "period": "fortnight", "reward": "x"}])
        self.assertTrue(any("MILESTONE_PERIODS" in e for e in self.errors_for(card)))

    def test_reader_text_drops_research_asides_and_flags_the_rest(self):
        errors = []
        self.assertEqual(cf.reader_text("SmartBuy hotels (page calculator)", "x", "p", errors), "SmartBuy hotels")
        self.assertEqual(cf.reader_text("Spend ₹2 lakh", "x", "p", errors), "Spend Rs 2 lakh")
        self.assertEqual(errors, [])
        cf.reader_text("the page says 2 a quarter", "x", "p", errors)
        self.assertEqual(len(errors), 1)

    def test_display_record_folds_tiers_and_hides_unconfirmed_figures(self):
        errors = []
        card = _card()
        card["earn"]["confidence"] = "unconfirmed"
        card["earn"]["base"] = {"points": None, "per_rupees": None, "text": "?"}
        rec = cf.display_record(card, {"slug": "hdfc-infinia"}, errors)
        self.assertEqual(rec["fees"]["tier"], "confirmed")
        self.assertEqual(rec["earn"], {"tier": "unconfirmed", "base": None, "accelerated": [], "excluded": [], "limits": None, "values": []})
        self.assertEqual(errors, [])

    def test_milestone_bonus_points_are_read_only_from_leading_counts(self):
        errors = []
        card = _card(milestones=[
            {"spend": 300000, "period": "year", "reward": "2,500 EDGE Miles on reaching Rs 3 lakh"},
            {"spend": 750000, "period": "year", "reward": "a further 5,000 bonus Reward Points"},
            {"spend": 500000, "period": "year", "reward": "Rs 5,000 worth flight vouchers"},
            {"spend": 150000, "period": "first 90 days", "reward": "1,000 Reward Points"},
        ])
        ms = cf.display_record(card, {"slug": "hdfc-infinia"}, errors)["milestones"]
        self.assertEqual([m["bonusPoints"] for m in ms], [2500, 5000, None, None])
        self.assertEqual([m["period"] for m in ms], ["year", "year", "year", "once"])

    def test_evidence_tokens_match_the_smoke_script_sampling(self):
        self.assertEqual(cf._slice("short"), None)
        long = "x" * 40 + "the middle part of a long quote is sampled here" + "y" * 10
        self.assertEqual(cf._slice(long), long[40:72])


pp = b._programme_profiles_module()
AIRLINE = {"slug": "singapore-krisflyer", "kind": "airline", "alliance": "Star Alliance"}


def _evidence(**over):
    d = {"slug": "singapore-krisflyer", "checked_on": "2026-12-11",
         "operator": {"name": "X", "alliance": "Star Alliance", "summary": "s", "source_url": "https://x"},
         "awards": {"confidence": "official", "source_name": "chart",
                    "chart": [{"from": "India (Zone 6)", "to": "Zone 1 (Singapore)", "cabin": "economy",
                               "miles_one_way": 19000, "level": "saver", "on": "own flights"}]}}
    d.update(over)
    return d


class ProgrammeProfiles(unittest.TestCase):
    def test_chart_rows_need_a_cabin_and_whole_miles(self):
        errors = []
        d = _evidence()
        d["awards"]["chart"].append({"from": "India (Zone 6)", "to": "Zone 1 (Singapore)", "miles_one_way": 1.5})
        pp.validate_evidence("singapore-krisflyer", d, AIRLINE, errors)
        self.assertTrue(any("no cabin" in e for e in errors))
        self.assertTrue(any("not a whole number" in e for e in errors))

    def test_a_block_that_says_something_needs_a_source(self):
        errors = []
        d = _evidence(rules={"miles_expire": "Three years.", "source_name": "not read"})
        pp.validate_evidence("singapore-krisflyer", d, AIRLINE, errors)
        self.assertTrue(any("rules says something but names no source" in e for e in errors))

    def test_only_official_charts_become_figures(self):
        errors = []
        d = _evidence()
        d["awards"]["confidence"] = "reported"
        self.assertEqual(pp.build_tables("air-india-maharaja-club", d, errors), [])
        self.assertEqual(errors, [])

    def test_every_official_row_lands_in_one_table_with_explicit_places(self):
        errors = []
        evidence = pp.load_evidence(errors)
        tables = pp.build_tables("singapore-krisflyer", evidence["singapore-krisflyer"], errors)
        self.assertEqual(errors, [])
        saver = next(t for t in tables if t["id"] == "saver")
        sin = next(r for r in saver["rows"] if r["to"] == "Singapore")
        self.assertEqual(sin["prices"], {"economy": 19000, "premium": 36000, "business": 45000, "first": 61500})
        self.assertEqual(sin["places"], ["singapore"])

    def test_miles_and_more_is_published_round_trip(self):
        errors = []
        evidence = pp.load_evidence(errors)
        [t] = pp.build_tables("miles-and-more", evidence["miles-and-more"], errors)
        self.assertEqual(t["trip"], "round-trip")
        europe = next(r for r in t["rows"] if "Europe" in r["to"])
        self.assertEqual(europe["prices"]["economy"], 50000)

    def test_a_destination_without_a_mapping_fails(self):
        errors = []
        d = _evidence()
        d["awards"]["chart"][0]["to"] = "Zone 99 (Atlantis)"
        pp.build_tables("singapore-krisflyer", d, errors)
        self.assertTrue(any("no TO entry" in e for e in errors))

    def test_reader_text_rejects_research_words(self):
        for s in ("Wikipedia lists these cities", "via search", "the first pass said", "reported 12 months"):
            self.assertTrue(pp.READER_BANNED.search(s), s)
        self.assertIsNone(pp.READER_BANNED.search("Miles last three years."))

    def test_air_india_shows_no_invented_chart(self):
        errors = []
        evidence = pp.load_evidence(errors)
        rec = pp.display_record("air-india-maharaja-club", evidence["air-india-maharaja-club"],
                                {"slug": "air-india-maharaja-club", "kind": "airline", "alliance": "Star Alliance"}, errors)
        self.assertEqual(rec["awards"]["tables"], [])
        self.assertEqual(rec["awards"]["chart"], "unread")


if __name__ == "__main__":
    unittest.main(verbosity=1)
