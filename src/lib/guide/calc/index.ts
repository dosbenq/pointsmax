// The calculation engine. The only place the site computes a number.
// Pure TypeScript: every function takes the data index explicitly, so it runs
// the same on the server (prerendered default state) and in the browser.
// The real data index is in ../client-data.ts.

export * from './types'
export { ClientDataError, createIndex, parseClientData, type DataIndex } from './data'
export {
  addToLedger, allocate, allowancesFor, allowancesForCard, changeApplies, changeDates, milesFor, roomInPoints, roomLeft, stepOf, termsAt, transfer,
  type Allocation, type CardAllowance, type Send, type TermsAt, type TransferOptions,
} from './transfer'
export { pointsNeeded, reachTarget, type Need, type ReachOptions } from './reverse'
export {
  ALLIANCES, POOR_RATE, THIN_SHARE, allianceOf, allocateWallet, cleanHoldings, findGaps, nextInWallet, planGoals, walletInsights, walletReach,
  type AllianceCoverage, type AllianceName, type CardRoute, type ChangeSoon, type Contribution, type Filler, type Gap, type Goal, type GoalPlan,
  type GoalResult, type Holding, type InsightOptions, type ProgrammeReach, type Suggestion, type WalletInsights, type WalletSend,
} from './wallet'
export { COVERED_SHARE, HEAVY_RATIO, SUGGESTION_LABEL, bankShortName, readWallet, suggestionReason, traits, withArticle, type Trait, type WalletRead } from './read'
export * from './format'
export { MIN_MODEST, MIN_SMALL, TIME_FAST_DAYS, TIME_FEW_DAYS, TIME_WEEK_DAYS, capPills, maxDays, minimumPills, timePill, type Pill } from './labels'
export {
  OVERLAP_CLOSE, OVERLAP_NEAR, OVERLAP_PARTIAL, bankStats, cardFaq, faqJsonLd, overlap, programmeStats, similarCards,
  type BankStats, type Faq, type Overlap, type ProgrammeStats,
} from './relations'
export { PROSE_TOKEN, ProseError, fillProse, hasLooseDigits } from './prose'
export { HEADLINE_LABEL, headlineRank, reachCount, reachPhrase, unstatedNote, type HeadlineRole, type ReachCount } from './reach'
export { CardFactsError, factsFor, parseCardFacts, type AcceleratedRate, type CardEarn, type CardEligibility, type CardFacts, type CardFactsFile, type CardFees, type CardPerks, type Caution, type EarnRate, type FeeAmount, type FeeWaiver, type Milestone, type MilestonePeriod, type PointValue } from './facts'
export {
  EXAMPLE_MONTHLY_SPEND, GOOD_FOREX, GOOD_PER_HUNDRED, GOOD_WAIVER, HEAVY_MONTHLY_SPEND, REVIEW_GROUPS, bankValues, basePointsFor, baseRate, byRate, feeAt, goodFor, groupOf,
  milesPer100, milestonesAt, oneDecimal, perHundredText, pointsPer100, programmeRates, watchOut, worseTier, yearOfTransfers, yearPicture,
  type FeeAtSpend, type MilesPer100, type MilestoneReached, type ProgrammeRate, type ReviewGroup, type Statement, type ValueBack, type YearPicture, type YearRow,
} from './review'
export { RATING, RATING_PART_KEYS, REACH_COUNT_FULL, REACH_WEIGHT, countShare, isAllianceAirline, notRatedReason, onScale, ordinal, rateAll, rateCard, ratingRank, ratingWhen, scoreText, type Rating, type RatingPart, type RatingPartKey, type RatingRank, type Scale } from './rating'
export {
  ACCELERATED_MULTIPLE, HIGH_FEE, HIGH_FOREX, LOW_FEE, lowerFirst, TIP_MONTHLY, VERDICT_TOKEN, VerdictError, WEAK_PER_HUNDRED, acceleratedWorthIt, cardVerdict, consByRule, earnRateText,
  fillVerdict, medianForex, milestoneValues, prosByRule, tipsByRule, tokenValue, verdictHasLooseDigits,
  type CardVerdict, type VerdictContext, type VerdictLine, type WrittenVerdict, type WrittenVerdictFile,
} from './review-verdict'
export { NOT_STATED_BY_BANK, cardBenefits, milestoneTerm, type BenefitLine, type CardBenefits } from './review-benefits'
export {
  ALLIANCE_KEYS, NO_MARK, bestAirline, cardReach, cardYear, contest, loungeLevel, loungeValue, markBest, reachValue, soleWinner,
  type AllianceKey, type CardReach, type CardYear, type Contest, type LoungeLevel, type Mark,
} from './head-to-head'
export {
  CABINS, CABIN_LABEL, ProfilesError, asOfText, cabinsIn, cheapestTo, coveredCabins, covers, entryPrice, parseProfiles, placeById, placesWithPrices, pricesTo, profileFor, walletIn, walletMiles,
  type AwardRow, type AwardTable, type Cabin, type ChartState, type HotelNights, type Place, type PlacePrice, type ProfilesFile, type ProgrammeProfile, type Trip,
} from './awards'
