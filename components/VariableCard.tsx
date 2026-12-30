
import React from 'react';
import { Variable } from '../types';

interface VariableCardProps {
  variable: Variable;
}

export const VariableCard: React.FC<VariableCardProps> = ({ variable }) => {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-bold text-indigo-700 font-mono text-sm">{variable.name}</h3>
        <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold ${
          variable.type === 'numeric' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
        }`}>
          {variable.type}
        </span>
      </div>
      <p className="text-sm text-slate-600 mb-3 italic">
        {variable.label || 'No label provided'}
      </p>
      
      {variable.valueLabels && Object.keys(variable.valueLabels).length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] font-semibold text-slate-400 mb-1 uppercase tracking-wider">Value Labels</p>
          <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
            {Object.entries(variable.valueLabels).slice(0, 10).map(([val, label]) => (
              <span key={val} className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                <span className="font-bold">{val}</span>: {label}
              </span>
            ))}
            {Object.keys(variable.valueLabels).length > 10 && (
              <span className="text-[10px] text-slate-400 italic">+{Object.keys(variable.valueLabels).length - 10} more...</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
