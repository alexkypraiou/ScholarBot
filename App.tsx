
import React, { useState } from 'react';
import { AppMode, AIProvider, TutorContext } from './types';
import GlassButton from './components/GlassButton';
import ResearchPanel from './components/ResearchPanel';
import LiveTutor from './components/LiveTutor';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.RESEARCH);
  const [provider, setProvider] = useState<AIProvider>(AIProvider.GEMINI);
  const [tutorContext, setTutorContext] = useState<TutorContext>(TutorContext.ACADEMIC);

  return (
    <div className="flex h-screen w-full bg-[#0d0d0d] text-gray-200 selection:bg-blue-500/30">
      {/* Sidebar - Apple-style Gray Glass */}
      <aside className="w-64 glass-dark border-r border-white/5 flex flex-col p-6 space-y-8 z-10">
        <div className="flex items-center gap-4 px-2">
          <div className={`w-11 h-11 rounded-2xl shadow-2xl flex items-center justify-center transition-all duration-700 ${tutorContext === TutorContext.ACADEMIC ? 'bg-blue-600 shadow-blue-900/20' : 'bg-amber-600 shadow-amber-900/20'}`}>
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-black text-white tracking-tighter">ScholarBot</h1>
            <p className="text-[9px] text-gray-500 uppercase tracking-[0.3em] font-black">Free Tier AI</p>
          </div>
        </div>

        <nav className="flex-1 space-y-3">
          <p className="text-[10px] text-gray-600 uppercase tracking-widest font-black px-2 mb-4">Εργαλεία</p>
          <GlassButton 
            onClick={() => setMode(AppMode.RESEARCH)}
            active={mode === AppMode.RESEARCH}
            className="w-full justify-start py-3.5 border border-white/5"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            Αναζήτηση Πηγών
          </GlassButton>
          <GlassButton 
            onClick={() => setMode(AppMode.LIVE_TUTOR)}
            active={mode === AppMode.LIVE_TUTOR}
            className="w-full justify-start py-3.5 border border-white/5"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
            Live Καθηγητής
          </GlassButton>
          
          <div className="pt-6 space-y-3">
            <p className="text-[10px] text-gray-600 uppercase tracking-widest font-black px-2 mb-4">Εξειδίκευση</p>
            <button 
              onClick={() => setTutorContext(TutorContext.ACADEMIC)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-bold rounded-2xl transition-all duration-300 ${tutorContext === TutorContext.ACADEMIC ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20 shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
            >
              <div className={`w-2 h-2 rounded-full ${tutorContext === TutorContext.ACADEMIC ? 'bg-blue-500 animate-pulse' : 'bg-gray-700'}`}></div>
              Academic Mode
            </button>
            <button 
              onClick={() => setTutorContext(TutorContext.ELECTRONICS)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-bold rounded-2xl transition-all duration-300 ${tutorContext === TutorContext.ELECTRONICS ? 'bg-amber-600/10 text-amber-400 border border-amber-500/20 shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
            >
              <div className={`w-2 h-2 rounded-full ${tutorContext === TutorContext.ELECTRONICS ? 'bg-amber-500 animate-pulse' : 'bg-gray-700'}`}></div>
              Electronics Mode
            </button>
          </div>
        </nav>

        <div className="p-4 glass rounded-[2rem] border border-white/10 space-y-3">
          <p className="text-[9px] text-gray-600 uppercase tracking-widest font-black">AI Status</p>
          <div className="flex items-center gap-3 text-[10px] font-bold text-green-500/80">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            Online & Active
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <main className="flex-1 relative overflow-hidden bg-[#0d0d0d]">
        <div className={`absolute top-0 right-0 w-[600px] h-[600px] blur-[150px] rounded-full pointer-events-none opacity-20 transition-all duration-1000 ${tutorContext === TutorContext.ACADEMIC ? 'bg-blue-600' : 'bg-amber-600'}`}></div>
        <div className="relative z-10 h-full">
          {mode === AppMode.RESEARCH ? (
            <ResearchPanel provider={provider} />
          ) : (
            <LiveTutor context={tutorContext} />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
