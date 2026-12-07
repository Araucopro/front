export type IIncomeStatementExpenseDetailType = "financial" | "operational" | "administrative"

export interface IIncomeStatementExpenseDetail {
    type: IIncomeStatementExpenseDetailType
    accepted: number
    rejected: number
}

export interface IIncomeStatementMonth {
    month: number
    label: string
    year: number
    salesIncome: number
    salesTax: number
    cogs: number
    grossProfit: number
    expenses: number
    rejectedExpenses: number
    purchases: number
    creditTax: number
    expenseDetail: IIncomeStatementExpenseDetail[]
    net: number
}

export interface IIncomeStatementTotals {
    salesIncome: number
    salesTax: number
    cogs: number
    grossProfit: number
    expenses: number
    rejectedExpenses: number
    purchases: number
    creditTax: number
    net: number
}

export interface IIncomeStatement {
    year: number
    storeId?: string
    months: IIncomeStatementMonth[]
    totals: IIncomeStatementTotals
}
