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

export const OVERVIEW: TypedDocumentNode<
  { months: string[]; categories: string[]; monthlySummary: MonthSummary[] },
  Record<string, never>
> = gql`
  query Overview {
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
  { setBudget: BudgetRow },
  { category: string; limit: number }
> = gql`
  mutation SetBudget($category: String!, $limit: Float!) {
    setBudget(category: $category, limit: $limit) {
      id
      category
      limit
      spent
    }
  }
`;

export const RESET_DEMO: TypedDocumentNode<{ resetDemo: boolean }, Record<string, never>> = gql`
  mutation ResetDemo {
    resetDemo
  }
`;
