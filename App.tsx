
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { SPSSData, Variable } from './types';
import { VariableCard } from './components/VariableCard';
import { InsightDashboard } from './components/InsightDashboard';
import { GoogleGenAI } from "@google/genai";

// Define window interface for external library
declare global {
  interface Window {
    SavReader: any;
  }
}

const App: React.FC = () => {
  const [data, setData] = useState<SPSSData | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'data' | 'insights' | 'chat'>('overview');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'ai', text: string }[]>([]);
  const [isChatting, setIsChatting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.sav') && !file.name.endsWith('.zsav')) {
      setError("Please upload a valid SPSS file (.sav or .zsav)");
      return;
    }

    setIsParsing(true);
    setError(null);
    setChatMessages([]);

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const buffer = e.target?.result as ArrayBuffer;
          // Some versions of sav-reader prefer Uint8Array over raw ArrayBuffer
          const uint8Array = new Uint8Array(buffer);
          const savReader = new window.SavReader(uint8Array);
          
          const meta = await savReader.getMeta();
          // Fetching rows. 
          const rows = await savReader.getAllRows();

          const variables: Variable[] = meta.variables.map((v: any) => ({
            name: v.name,
            label: v.label,
            type: v.type === 0 ? 'numeric' : 'string',
            width: v.width,
            decimals: v.decimals,
            valueLabels: v.valueLabels,
            missingValues: v.missingValues
          }));

          setData({
            fileName: file.name,
            rowCount: meta.header?.nCases || rows.length,
            variables,
            rows
          });
          setActiveTab('overview');
        } catch (err: any) {
          console.error("SPSS Parsing Error:", err);
          setError(`Failed to parse SPSS file: ${err.message || "Unknown error"}. Ensure the file is a standard SPSS .sav file.`);
        } finally {
          setIsParsing(false);
        }
      };
      reader.onerror = () => {
        setError("File reading failed.");
        setIsParsing(false);
      };
      reader.readAsArrayBuffer(file);
    } catch (err) {
      setError("An error occurred while reading the file.");
      setIsParsing(false);
    }
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !data || isChatting) return;

    const userMessage = chatInput;
    setChatMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setChatInput('');
    setIsChatting(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const model = 'gemini-3-flash-preview';
      
      const variableSummary = data.variables.map(v => `${v.name} (${v.label || 'no label'}): ${v.type}`).join(', ');
      const dataSample = JSON.stringify(data.rows.slice(0, 5));

      const prompt = `
        You are an expert data scientist analyzing an SPSS dataset.
        Dataset: ${data.fileName}
        Variables: ${variableSummary}
        Sample Rows: ${dataSample}
        Total Cases: ${data.rowCount}

        The user is asking: "${userMessage}"
        Provide a detailed, helpful, and statistically sound answer based on the dataset metadata and sample.
      `;

      const response = await ai.models.generateContent({
        model,
        contents: prompt
      });

      const aiText = response.text || "I'm sorry, I couldn't process that request.";
      setChatMessages(prev => [...prev, { role: 'ai', text: aiText }]);
    } catch (err) {
      console.error(err);
      setChatMessages(prev => [...prev, { role: 'ai', text: "Sorry, I encountered an error while trying to answer your question." }]);
    } finally {
      setIsChatting(false);
    }
  };

  const reset = () => {
    setData(null);
    setError(null);
    setChatMessages([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-1.5 rounded-lg shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
              SPSS Insight Engine
            </h1>
          </div>
          {data && (
            <button 
              onClick={reset}
              className="text-sm font-medium text-slate-500 hover:text-red-600 transition-colors flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-red-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Clear Data
            </button>
          )}
        </div>
      </header>

      <main className="flex-grow max-w-7xl mx-auto px-4 py-8 w-full">
        {!data ? (
          <div className="max-w-xl mx-auto mt-12">
            <div className="bg-white rounded-2xl shadow-xl p-8 border border-slate-200 text-center">
              <div className="mb-6">
                <div className="mx-auto w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-slate-800">Upload SPSS Data</h2>
                <p className="text-slate-500 mt-2">Bring your .sav or .zsav files for intelligent analysis</p>
              </div>

              <div 
                className={`relative border-2 border-dashed rounded-xl p-12 transition-all ${
                  isParsing ? 'border-indigo-400 bg-indigo-50' : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50'
                }`}
              >
                {isParsing ? (
                  <div className="flex flex-col items-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-4"></div>
                    <p className="text-indigo-700 font-medium">Processing Binary Data...</p>
                  </div>
                ) : (
                  <>
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept=".sav,.zsav"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="space-y-4">
                      <p className="text-sm font-medium text-slate-600">Click to browse or drag and drop</p>
                      <div className="flex justify-center gap-4">
                        <span className="text-xs bg-slate-200 text-slate-600 px-2 py-1 rounded">SPSS (.sav)</span>
                        <span className="text-xs bg-slate-200 text-slate-600 px-2 py-1 rounded">Compressed (.zsav)</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {error && (
                <div className="mt-6 p-4 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100 text-left">
                  <div className="flex gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    <span>{error}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6 flex flex-col h-full">
            {/* File Info Bar */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold text-slate-800 truncate" title={data.fileName}>{data.fileName}</h2>
                  <p className="text-xs text-slate-500 uppercase tracking-wide font-semibold">
                    {data.rowCount.toLocaleString()} Cases • {data.variables.length} Variables
                  </p>
                </div>
              </div>

              <div className="flex bg-slate-100 p-1 rounded-lg">
                {[
                  { id: 'overview', label: 'Variables' },
                  { id: 'data', label: 'Raw Data' },
                  { id: 'insights', label: 'Dashboard' },
                  { id: 'chat', label: 'Chat with AI' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                      activeTab === tab.id 
                        ? 'bg-white text-indigo-600 shadow-sm' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-grow">
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-fadeIn">
                  {data.variables.map((v, i) => (
                    <VariableCard key={i} variable={v} />
                  ))}
                </div>
              )}

              {activeTab === 'data' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm animate-fadeIn">
                  <div className="overflow-x-auto max-h-[70vh]">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-slate-50 z-10">
                        <tr>
                          <th className="px-4 py-3 text-xs font-bold text-slate-400 border-b uppercase font-mono">#</th>
                          {data.variables.slice(0, 15).map(v => (
                            <th key={v.name} className="px-4 py-3 text-xs font-bold text-slate-600 border-b uppercase whitespace-nowrap">
                              <span className="block text-indigo-600">{v.name}</span>
                              <span className="block font-normal text-[10px] text-slate-400 max-w-[120px] truncate">{v.label}</span>
                            </th>
                          ))}
                          {data.variables.length > 15 && (
                            <th className="px-4 py-3 text-xs font-bold text-slate-300 border-b uppercase italic italic">
                              +{data.variables.length - 15} more...
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.rows.slice(0, 100).map((row, i) => (
                          <tr key={i} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-2 text-xs text-slate-400 font-mono border-r border-slate-50">{i + 1}</td>
                            {data.variables.slice(0, 15).map(v => {
                              const rawVal = row[v.name];
                              const labelVal = v.valueLabels?.[rawVal];
                              return (
                                <td key={v.name} className="px-4 py-2 text-sm text-slate-700 whitespace-nowrap">
                                  {labelVal !== undefined ? (
                                    <span title={`Raw: ${rawVal}`} className="flex flex-col">
                                      <span className="font-medium">{labelVal}</span>
                                      <span className="text-[10px] text-slate-400">({rawVal})</span>
                                    </span>
                                  ) : (
                                    String(rawVal ?? '')
                                  )}
                                </td>
                              );
                            })}
                            {data.variables.length > 15 && (
                              <td className="px-4 py-2 bg-slate-50/50"></td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
                    <p className="text-sm text-slate-500">
                      Showing preview of 100 rows out of {data.rowCount.toLocaleString()}.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'insights' && (
                <InsightDashboard data={data} />
              )}

              {activeTab === 'chat' && (
                <div className="flex flex-col h-[70vh] bg-white rounded-xl border border-slate-200 shadow-sm animate-fadeIn overflow-hidden">
                  <div className="flex-grow overflow-y-auto p-6 space-y-4 bg-slate-50/30">
                    {chatMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-4">
                        <div className="p-4 bg-indigo-50 text-indigo-600 rounded-full">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                          </svg>
                        </div>
                        <h3 className="text-lg font-bold text-slate-800">Chat with your Data</h3>
                        <p className="text-slate-500 max-w-md">Ask specific questions about your variables, distributions, or request advanced summaries.</p>
                        <div className="flex flex-wrap justify-center gap-2 mt-4">
                          {["Summarize this data", "What are the key variables?", "Explain the value labels"].map(q => (
                            <button 
                              key={q}
                              onClick={() => setChatInput(q)}
                              className="text-xs bg-white border border-slate-200 px-3 py-1.5 rounded-full hover:border-indigo-400 hover:text-indigo-600 transition-colors shadow-sm"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      chatMessages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] rounded-2xl p-4 ${
                            msg.role === 'user' 
                              ? 'bg-indigo-600 text-white shadow-md' 
                              : 'bg-white border border-slate-200 text-slate-800 shadow-sm'
                          }`}>
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                          </div>
                        </div>
                      ))
                    )}
                    {isChatting && (
                      <div className="flex justify-start">
                        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                          <div className="flex gap-1">
                            <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></div>
                            <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                            <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <div className="p-4 border-t border-slate-200 bg-white">
                    <form onSubmit={handleChat} className="flex gap-2">
                      <input 
                        type="text" 
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Ask a question about your data..."
                        className="flex-grow px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                      />
                      <button 
                        disabled={isChatting || !chatInput.trim()}
                        className="bg-indigo-600 text-white px-5 py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm flex items-center gap-2"
                      >
                        {isChatting ? 'Thinking...' : 'Send'}
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="py-8 text-center text-slate-400 text-sm border-t border-slate-100 bg-white">
        <p>&copy; 2024 SPSS Insight Engine. Secure, private, and powered by Gemini Flash.</p>
      </footer>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s ease-out forwards;
        }
      `}</style>
    </div>
  );
};

export default App;
