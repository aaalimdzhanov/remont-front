import { describe, expect, it } from 'vitest'
import { defaultMarketplaceTab, marketplaceTabFromQuery, marketplaceTabQueryValue, marketplaceTabs } from '~/utils/marketplaceTabs'

describe('marketplace tabs', () => {
  it('calculator is the first tab and the default for guests and clients', () => {
    expect(marketplaceTabs(false)).toEqual(['calculator', 'requests', 'masters'])
    expect(defaultMarketplaceTab(false)).toBe('calculator')
    expect(marketplaceTabFromQuery(undefined, false)).toBe('calculator')
  })

  it('contractors have no calculator: requests by default, ?tab=calculator ignored', () => {
    expect(marketplaceTabs(true)).toEqual(['requests', 'masters'])
    expect(marketplaceTabFromQuery(undefined, true)).toBe('requests')
    expect(marketplaceTabFromQuery('calculator', true)).toBe('requests')
  })

  it('reads ?tab= and falls back on junk', () => {
    expect(marketplaceTabFromQuery('requests', false)).toBe('requests')
    expect(marketplaceTabFromQuery(['masters'], false)).toBe('masters')
    expect(marketplaceTabFromQuery('offers', false)).toBe('calculator')
  })

  it('round-trips through the query; the calculator keeps the URL clean', () => {
    for (const isContractor of [false, true]) {
      for (const tab of marketplaceTabs(isContractor)) {
        expect(marketplaceTabFromQuery(marketplaceTabQueryValue(tab, isContractor), isContractor)).toBe(tab)
      }
    }
    expect(marketplaceTabQueryValue('calculator', false)).toBeUndefined()
    expect(marketplaceTabQueryValue('requests', false)).toBe('requests')
  })
})
