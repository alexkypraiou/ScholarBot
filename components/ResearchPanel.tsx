
import React, { useState } from 'react';
import GlassButton from './GlassButton';
import { performAcademicResearch, performLocalResearch, generateEducationalImage } from '../services/aiService';
import { ChatMessage, AIProvider } from '../types';

interface ResearchPanelProps {
  provider: AIProvider;
}

const ResearchPanel: React.FC<ResearchPanelProps> = ({ provider }) => {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const handleSearch = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    const userMsg: ChatMessage = { role: 'user', content: topic, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    
    try {
      let research;
      if (provider === AIProvider.GEMINI) {
        research = await performAcademicResearch(topic);
      } else {
        research = await performLocalResearch(topic);
      }

      let imageUrl = null;
      if (provider === AIProvider.GEMINI) {
        imageUrl = await generateEducationalImage(research.imagePrompt);
      }
      
      const botMsg: ChatMessage = {
        role: 'assistant',
        content: research.text,
        sources: research.sources,
        images: imageUrl ? [imageUrl] : [],
        timestamp: Date.now()
      };
      
      setMessages(prev => [...prev, botMsg]);
      setTopic('');
    } catch (err: any) {
      alert(err.message || "Παρουσιάστηκε σφάλμα.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-5xl mx-auto p-6 space-y-6 overflow-hidden">
      <div className="glass p-4 rounded-3xl flex items-center gap-4 shadow-2xl">
        <input 
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          placeholder={provider === AIProvider.GEMINI ? "Τι θέλετε να αναλύσουμε σήμερα;" : "Τοπική ανάλυση (Privacy Mode)..."}
          className="flex-1 bg-transparent border-none outline-none text-white placeholder-gray-500 text-lg px-4"
        />
        <GlassButton onClick={handleSearch} disabled={loading} active className={provider === AIProvider.GEMINI ? "bg-blue-600" : "bg-purple-600"}>
          {loading ? 'Έρευνα...' : 'Έναρξη'}
        </GlassButton>
      </div>

      <div className="flex-1 overflow-y-auto space-y-8 pb-10 pr-2">
        {messages.map((msg, i) => (
          <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[90%] p-6 rounded-3xl ${msg.role === 'user' ? 'bg-blue-600/20 border border-blue-500/30' : 'glass-dark border border-white/5'}`}>
              <div className="text-gray-100 leading-relaxed whitespace-pre-wrap text-sm md:text-base">
                {msg.content}
              </div>
              
              {msg.images && msg.images.length > 0 && (
                <div className="mt-8 rounded-3xl overflow-hidden shadow-2xl border border-white/10 group relative">
                   <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-6">
                      <p className="text-white text-xs font-medium">Ακαδημαϊκή Οπτικοποίηση</p>
                   </div>
                  <img src={msg.images[0]} alt="Diagram" className="w-full object-cover max-h-[400px]" />
                </div>
              )}

              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-8 pt-6 border-t border-white/10">
                  <div className="flex items-center gap-2 mb-6">
                    <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Προτεινόμενη Ακαδημαϊκή Βιβλιογραφία</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {msg.sources.map((src, idx) => (
                      <a key={idx} href={src.uri} target="_blank" rel="noopener noreferrer" className="glass p-4 rounded-2xl hover:bg-white/10 transition-all border border-white/5 hover:border-blue-500/30 flex flex-col gap-2">
                        <div className="flex items-start justify-between">
                          <span className="text-blue-400">
                             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                          </span>
                          <span className="text-[9px] bg-white/5 px-2 py-0.5 rounded text-gray-500 font-bold uppercase">PDF/Article</span>
                        </div>
                        <span className="text-xs text-gray-200 font-semibold line-clamp-2 leading-relaxed">{src.title}</span>
                        <span className="text-[10px] text-blue-300/60 truncate mt-1">{new URL(src.uri).hostname}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-center py-4">
            <div className="glass px-6 py-3 rounded-full border border-blue-500/20 flex items-center gap-3">
              <div className="relative w-4 h-4">
                 <div className="absolute inset-0 border-2 border-blue-500/20 rounded-full"></div>
                 <div className="absolute inset-0 border-2 border-t-blue-500 rounded-full animate-spin"></div>
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Σύνθεση Αποτελεσμάτων...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResearchPanel;
