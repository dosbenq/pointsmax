// Where Americans bank, hold cards and invest, and how to tell whose a
// downloaded file is: its name, and the bank's own number in a Quicken or
// QuickBooks file. Plain data.

import type { Source } from '../sources'

export type UsSourceId =
  | 'chase' | 'bofa' | 'wells' | 'citi' | 'capone' | 'usbank' | 'pnc' | 'truist' | 'tdbank' | 'amex' | 'discover' | 'apple' | 'ally' | 'marcus' | 'sofi' | 'usaa' | 'navyfed'
  | 'fidelity' | 'schwab' | 'vanguard' | 'robinhood' | 'etrade' | 'merrill'

export interface UsSource extends Source {
  /** How its downloads, or the file's own header, name it. */
  named: RegExp
  /** The bank's number (FID) in an OFX file. */
  fid?: string[]
}

const s = (id: UsSourceId, name: string, kind: Source['kind'], named: RegExp, fid?: string[]): UsSource => ({ id, name, kind, domains: [], passwords: [], named, fid })

export const US_SOURCES: UsSource[] = [
  s('chase', 'Chase', 'bank', /\bchase|\bB1\b/i, ['10898']),
  s('bofa', 'Bank of America', 'bank', /bank ?of ?america|\bbofa|\bHAN\b/i, ['5959', '6805', '6812']),
  s('wells', 'Wells Fargo', 'bank', /wells ?fargo|^WF$/i, ['3000']),
  s('citi', 'Citi', 'bank', /\bciti/i, ['24909']),
  s('capone', 'Capital One', 'bank', /capital ?one|\b360 ?(checking|performance)/i, ['1001', '2001']),
  s('usbank', 'U.S. Bank', 'bank', /u\.?s\.? ?bank/i, ['1401']),
  s('pnc', 'PNC', 'bank', /\bpnc\b/i),
  s('truist', 'Truist', 'bank', /truist/i),
  s('tdbank', 'TD Bank', 'bank', /td ?bank/i),
  s('amex', 'American Express', 'bank', /amex|american ?express/i, ['3101']),
  s('discover', 'Discover', 'bank', /discover/i, ['7101', '12610']),
  s('apple', 'Apple Card', 'bank', /apple ?card/i),
  s('ally', 'Ally Bank', 'bank', /\bally\b/i, ['6157']),
  s('marcus', 'Marcus', 'bank', /marcus/i),
  s('sofi', 'SoFi', 'bank', /\bsofi/i),
  s('usaa', 'USAA', 'bank', /usaa/i, ['24591']),
  s('navyfed', 'Navy Federal', 'bank', /navy ?fed/i),
  s('fidelity', 'Fidelity', 'holdings', /fidelity|^Portfolio_Positions/i),
  s('schwab', 'Charles Schwab', 'holdings', /schwab/i),
  s('vanguard', 'Vanguard', 'holdings', /vanguard|^ofxdownload/i),
  s('robinhood', 'Robinhood', 'holdings', /robinhood/i),
  s('etrade', 'E*TRADE', 'holdings', /e\*?trade/i),
  s('merrill', 'Merrill', 'holdings', /merrill/i),
]
