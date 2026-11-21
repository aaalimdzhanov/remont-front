// Вкладки главной (/marketplace): «Калькулятор» / «Заявки» / «Мастера».
// Состояние — в query ?tab=, а не в store: ссылки снаружи (футер, промо-
// слайдер, смета в конструкторе) открывают нужную вкладку сразу.
//
// Без ?tab — вкладка по умолчанию: калькулятор у гостя и клиента, у мастера
// калькулятора нет — у него «Заявки». ?tab=calculator в ссылках не пишем:
// это и есть вид по умолчанию, так URL главной остаётся чистым.
export type MarketplaceTab = 'calculator' | 'requests' | 'masters'

export function marketplaceTabs(isContractor: boolean): MarketplaceTab[] {
  return isContractor ? ['requests', 'masters'] : ['calculator', 'requests', 'masters']
}

export function defaultMarketplaceTab(isContractor: boolean): MarketplaceTab {
  return isContractor ? 'requests' : 'calculator'
}

// Значение ?tab= → вкладка. Мусор или недоступная вкладка (калькулятор у
// мастера) → вкладка по умолчанию, не ошибка.
export function marketplaceTabFromQuery(value: unknown, isContractor: boolean): MarketplaceTab {
  const v = Array.isArray(value) ? value[0] : value
  const tabs = marketplaceTabs(isContractor)
  return typeof v === 'string' && (tabs as string[]).includes(v) ? v as MarketplaceTab : defaultMarketplaceTab(isContractor)
}

// Вкладка → значение ?tab= (undefined — убрать параметр). requests пишется
// явно: у гостя и клиента без параметра открылся бы калькулятор.
export function marketplaceTabQueryValue(tab: MarketplaceTab, isContractor: boolean): string | undefined {
  return tab === defaultMarketplaceTab(isContractor) && tab === 'calculator' ? undefined : tab
}
