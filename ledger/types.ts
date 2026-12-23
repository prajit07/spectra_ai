export interface MoneyTrailHop {
  transaction_id: string;
  hop_number: number;
  source_account_id: string;
  source_account_number: string;
  target_account_id: string;
  target_account_number: string;
  amount: number;
  timestamp: string;
  channel: string;
  status: string;
  type?: string;
  layering_stage?: string;
  is_suspicious?: boolean | null;
  just_below_threshold?: boolean | null;
  time_elapsed_minutes?: number;
  cumulative_amount: number;
  is_complaint_linked: boolean;
  complaint_ids: string[];
}
export interface MoneyTrailResponse {
  root_account_id: string;
  root_account_number: string;
  direction: string;
  max_depth: number;
  total_flow_amount: number;
  layer_count: number;
  hops_count: number;
  unique_accounts_count: number;
  total_duration_minutes: number;
  hops: MoneyTrailHop[];
  nodes: any[];
  links: any[];
}
export interface CytoscapeElement {
  data: {
    id: string;
    label: string;
    type?: string;
    source?: string;
    target?: string;
    risk_score?: number;
    risk_level?: string;
    subtitle?: string;
    amount?: number;
    channel?: string;
    is_suspicious?: boolean;
    details?: any;
    [key: string]: any;
  };
  classes?: string;
}
