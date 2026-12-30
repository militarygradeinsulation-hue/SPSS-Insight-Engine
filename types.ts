
export interface Variable {
  name: string;
  label: string;
  type: 'numeric' | 'string';
  width: number;
  decimals: number;
  valueLabels?: Record<string, string>;
  missingValues?: any[];
}

export interface SPSSData {
  fileName: string;
  rowCount: number;
  variables: Variable[];
  rows: any[];
}

export interface InsightReport {
  summary: string;
  keyFindings: Array<{
    title: string;
    description: string;
    importance: 'high' | 'medium' | 'low';
  }>;
  suggestedCharts: Array<{
    type: string;
    variables: string[];
    reason: string;
  }>;
}
