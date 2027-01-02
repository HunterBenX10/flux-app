import { gql } from "@apollo/client";
import type { TypedDocumentNode } from "@apollo/client";

export interface Tx {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: "EXPENSE" | "INCOME";
  category: string;
}
export interface BudgetRow {
  id: string;
  category: string;
  limit: number;
  spent: number;
}
export interface MonthSummary {
  month: string;
  income: number;
  expenses: number;
  net: number;
}
export interface CategoryTotal {
  category: string;
  total: number;
  count: number;
}

export interface PreviousPeriod {
  month: string;
  income: number;
  expenses: number;
  throughDay: number | null;
}

export interface Viewer {
  name: string;
  email: string;
}

export const OVERVIEW: TypedDocumentNode<
  { viewer: Viewer | null; months: string[]; categories: string[]; monthlySummary: MonthSummary[] },
  Record<string, never>
> = gql`
  query Overview {
    viewer {
      name
      email
    }
    months
    categories
    monthlySummary {
      month
      income
      expenses
      net
    }
  }
`;

export const MONTH_DETAIL: TypedDocumentNode<
  { budgets: BudgetRow[]; categoryBreakdown: CategoryTotal[]; previousPeriod: PreviousPeriod | null },
  { month: string; today: string }
> = gql`
  query MonthDetail($month: String!, $today: String!) {
    previousPeriod(month: $month, today: $today) {
      month
      income
      expenses
      throughDay
    }
    budgets(month: $month) {
      id
      category
      limit
      spent
    }
    categoryBreakdown(month: $month) {
      category
      total
      count
    }
  }
`;

export const TRANSACTIONS: TypedDocumentNode<
  { transactions: { items: Tx[]; total: number } },
  { month?: string; category?: string; search?: string; limit?: number; offset?: number }
> = gql`
  query Transactions($month: String, $category: String, $search: String, $limit: Int, $offset: Int) {
    transactions(month: $month, category: $category, search: $search, limit: $limit, offset: $offset) {
      total
      items {
        id
        date
        description
        amount
        type
        category
      }
    }
  }
`;

export const ADD_TRANSACTION: TypedDocumentNode<
  { addTransaction: Tx },
  { input: Omit<Tx, "id"> }
> = gql`
  mutation AddTransaction($input: NewTransaction!) {
    addTransaction(input: $input) {
      id
      date
      description
      amount
      type
      category
    }
  }
`;

export const UPDATE_TRANSACTION: TypedDocumentNode<
  { updateTransaction: Tx },
  { id: string; input: Omit<Tx, "id"> }
> = gql`
  mutation UpdateTransaction($id: ID!, $input: NewTransaction!) {
    updateTransaction(id: $id, input: $input) {
      id
      date
      description
      amount
      type
      category
    }
  }
`;

export const DELETE_TRANSACTION: TypedDocumentNode<{ deleteTransaction: string }, { id: string }> = gql`
  mutation DeleteTransaction($id: ID!) {
    deleteTransaction(id: $id)
  }
`;

export const SET_BUDGET: TypedDocumentNode<
  { setBudget: string },
  { category: string; limit: number }
> = gql`
  mutation SetBudget($category: String!, $limit: Float!) {
    setBudget(category: $category, limit: $limit)
  }
`;

export const RESET_DEMO: TypedDocumentNode<{ resetDemo: boolean }, Record<string, never>> = gql`
  mutation ResetDemo {
    resetDemo
  }
`;

export interface Insight {
  id: string;
  tone: "GOOD" | "WARNING" | "INFO";
  title: string;
  detail: string;
  category: string | null;
}
export interface RecurringBill {
  name: string;
  category: string;
  amount: number;
  nextDate: string;
  previousAmount: number | null;
  changedOn: string | null;
}
export interface Forecast {
  month: string;
  daysLeft: number;
  spent: number;
  billsLeft: number;
  everydayLeft: number;
  total: number;
  usualIncome: number;
}
export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  targetDate: string | null;
}

export const INSIGHTS: TypedDocumentNode<{ insights: Insight[] }, { month: string; today: string }> = gql`
  query Insights($month: String!, $today: String!) {
    insights(month: $month, today: $today) {
      id
      tone
      title
      detail
      category
    }
  }
`;

export const OUTLOOK: TypedDocumentNode<
  { forecast: Forecast | null; recurringBills: RecurringBill[] },
  { today: string }
> = gql`
  query Outlook($today: String!) {
    forecast(today: $today) {
      month
      daysLeft
      spent
      billsLeft
      everydayLeft
      total
      usualIncome
    }
    recurringBills(today: $today) {
      name
      category
      amount
      nextDate
      previousAmount
      changedOn
    }
  }
`;

export const GOALS: TypedDocumentNode<{ goals: Goal[] }, Record<string, never>> = gql`
  query Goals {
    goals {
      id
      name
      target
      saved
      targetDate
    }
  }
`;

type GoalInput = Omit<Goal, "id">;

export const ADD_GOAL: TypedDocumentNode<{ addGoal: Goal }, { input: GoalInput }> = gql`
  mutation AddGoal($input: GoalInput!) {
    addGoal(input: $input) {
      id
      name
      target
      saved
      targetDate
    }
  }
`;

export const UPDATE_GOAL: TypedDocumentNode<{ updateGoal: Goal }, { id: string; input: GoalInput }> = gql`
  mutation UpdateGoal($id: ID!, $input: GoalInput!) {
    updateGoal(id: $id, input: $input) {
      id
      name
      target
      saved
      targetDate
    }
  }
`;

export const DELETE_GOAL: TypedDocumentNode<{ deleteGoal: string }, { id: string }> = gql`
  mutation DeleteGoal($id: ID!) {
    deleteGoal(id: $id)
  }
`;

export const IMPORT_TRANSACTIONS: TypedDocumentNode<
  { importTransactions: { added: number; duplicates: number; latestMonth: string | null } },
  { input: Omit<Tx, "id">[] }
> = gql`
  mutation ImportTransactions($input: [NewTransaction!]!) {
    importTransactions(input: $input) {
      added
      duplicates
      latestMonth
    }
  }
`;
