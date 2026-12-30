
import React, { useState, useEffect } from 'react';
import { SPSSData, InsightReport } from '../types';
import { analyzeSPSSData } from '../services/geminiService';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line 
} from 'recharts';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

interface InsightDashboardProps {
  data: SPSSData;
}

export const InsightDashboard: React.FC<InsightDashboardProps> = ({ data }) => {
  const [report, setReport] = useState<InsightReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchInsights = async () => {
      setLoading(true);
      try {
        const res = await analyzeSPSSData(data);
        setReport(res);
      } catch (err) {
        console.error(err);
        setError("Failed to generate AI insights. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    fetchInsights();
  }, [data]);

  const getChartData = (variableName: string) => {
    const variable = data.variables.find(v => v.name === variableName);
    const counts: Record<string, number> = {};
    
    data.rows.forEach(row => {
      let val = row[variableName];
      // Map to label if it exists
      if (variable?.valueLabels && variable.valueLabels[val] !== undefined) {
        val = variable.valueLabels[val];
      }
      const displayVal = val === null || val === undefined ? '(Missing)' : String(val);
      counts[displayVal] = (counts[displayVal] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10); // Limit to top 10 categories
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        <p className="text-slate-500 animate-pulse">Gemini is analyzing your dataset...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 rounded-xl border border-red-100">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {report && (
        <section className="bg-gradient-to-br from-indigo-50 to-white p-6 rounded-xl border border-indigo-100 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <span className="p-2 bg-indigo-600 text-white rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
              </svg>
            </span>
            <h2 className="text-xl font-bold text-slate-800">AI Data Narrative</h2>
          </div>
          <p className="text-slate-600 leading-relaxed text-lg mb-6">{report.summary}</p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {report.keyFindings.map((finding, idx) => (
              <div key={idx} className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                   <h4 className="font-bold text-slate-800">{finding.title}</h4>
                   <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold ${
                     finding.importance === 'high' ? 'bg-red-100 text-red-700' : 
                     finding.importance === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                   }`}>
                     {finding.importance}
                   </span>
                </div>
                <p className="text-xs text-slate-500">{finding.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {report?.suggestedCharts.map((chart, idx) => {
          const chartData = getChartData(chart.variables[0]);
          return (
            <div key={idx} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col">
              <div className="mb-4">
                <h3 className="text-lg font-bold text-slate-800 capitalize">{chart.type} Distribution: {chart.variables[0]}</h3>
                <p className="text-sm text-slate-500 italic mt-1">{chart.reason}</p>
              </div>
              
              <div className="h-[300px] w-full mt-auto">
                <ResponsiveContainer width="100%" height="100%">
                  {chart.type.toLowerCase().includes('bar') ? (
                    <BarChart data={chartData} layout="vertical" margin={{ left: 40, right: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" />
                      <YAxis dataKey="name" type="category" width={80} style={{ fontSize: '12px' }} />
                      <Tooltip />
                      <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  ) : (
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
