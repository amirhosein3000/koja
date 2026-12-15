import type { Listing, Match, Pair } from './types.ts'

const EPSILON = 1e-8

function validPair(pair: Pair): boolean {
  return Number.isFinite(pair.deposit) && Number.isFinite(pair.rent) && pair.deposit >= 0 && pair.rent >= 0
}

function fits(pair: Pair, budget: Pair): boolean {
  return validPair(pair) && pair.deposit <= budget.deposit && pair.rent <= budget.rent
}

function excluded(reason: string): Match {
  return { kind: 'excluded', pair: null, reason }
}

/** All amounts are in millions of tomans. Only estimates use the assumed rate. */
export function matchBudget(listing: Listing, budget: Pair, rate = 0.03): Match {
  if (!validPair(listing) || !validPair(budget)) {
    return excluded('مبلغ‌های آگهی یا بودجه معتبر نیستند.')
  }
  if (fits(listing, budget)) {
    return {
      kind: 'direct',
      pair: { deposit: listing.deposit, rent: listing.rent },
      reason: 'مبلغ‌های درج‌شده در هر دو سقف بودجه جا می‌شوند.',
    }
  }

  const offer = listing.offers?.find((pair) => fits(pair, budget))
  if (offer) {
    return {
      kind: 'explicit',
      pair: { deposit: offer.deposit, rent: offer.rent },
      reason: 'پیشنهاد دیگری در آگهی آمده که در هر دو سقف بودجه جا می‌شود.',
    }
  }

  if (listing.blocked) return excluded('تبدیل مبلغ در آگهی منع شده است.')
  if (!listing.convertible) return excluded('مبلغ درج‌شده خارج از بودجه است و امکان تبدیل تأیید نشده است.')
  if (!Number.isFinite(rate) || rate <= 0) return excluded('نرخ تبدیل معتبر نیست.')

  const min = listing.minDeposit ?? 0
  const max = listing.maxDeposit ?? Infinity
  if (!Number.isFinite(min) || min < 0 || Number.isNaN(max) || max < min) {
    return excluded('بازهٔ تبدیل آگهی معتبر نیست.')
  }

  // Use as much deposit as the budget and stated bounds permit. Stop at zero rent.
  const deposit = Math.min(budget.deposit, max, listing.deposit + listing.rent / rate)
  if (deposit < min) return excluded('حداقل ودیعهٔ اعلام‌شده با بودجه سازگار نیست.')
  const rawRent = listing.rent + (listing.deposit - deposit) * rate
  if (rawRent < -EPSILON || rawRent > budget.rent + EPSILON) {
    return excluded('در بازهٔ تبدیل، هر دو مبلغ در سقف بودجه جا نمی‌شوند.')
  }
  const rent = Math.min(budget.rent, Math.max(0, Number(rawRent.toFixed(10))))
  return {
    kind: 'estimate',
    pair: { deposit, rent },
    reason: 'مبلغ با نرخ فرضی تبدیل برآورد شده و نیاز به تأیید آگهی‌دهنده دارد.',
  }
}
