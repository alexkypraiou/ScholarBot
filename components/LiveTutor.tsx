
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import GlassButton from './GlassButton';
import { TutorContext, WhiteboardPage } from '../types';

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

interface LiveTutorProps {
  context: TutorContext;
}

const LiveTutor: React.FC<LiveTutorProps> = ({ context }) => {
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<{role: 'user' | 'bot', text: string}[]>([]);
  const [currentBotMsg, setCurrentBotMsg] = useState('');
  const [currentUserMsg, setCurrentUserMsg] = useState('');
  const [boardPages, setBoardPages] = useState<WhiteboardPage[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);

  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sessionRef = useRef<any>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastInputTextRef = useRef('');

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, currentBotMsg, currentUserMsg]);

  useEffect(() => {
    return () => {
      audioContextRef.current?.close();
      outputAudioContextRef.current?.close();
    };
  }, []);

  const activePage = useMemo(() => boardPages.find(p => p.id === activePageId), [boardPages, activePageId]);

  const getViewerUrl = (uri: string) => {
    const lowerUri = uri.toLowerCase();
    if (lowerUri.includes('.pdf') || lowerUri.includes('researchgate') || lowerUri.includes('arxiv')) {
      return `https://docs.google.com/viewer?url=${encodeURIComponent(uri)}&embedded=true`;
    }
    return uri;
  };

  const stopBotAudio = () => {
    if (sourcesRef.current.size > 0) {
      sourcesRef.current.forEach(s => {
        try { s.stop(); } catch(e) {}
      });
      sourcesRef.current.clear();
      nextStartTimeRef.current = 0;
    }
  };

  const startSession = async () => {
    if (isActive) return;
    setError(null);
    setMicLevel(0);
    
    try {
      // 1. Request mic access with instructions
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(err => {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          throw new Error("⚠️ Η πρόσβαση στο μικρόφωνο απορρίφθηκε. Παρακαλώ πατήστε το εικονίδιο της 'Κλειδαριάς' πάνω αριστερά στην μπάρα του Browser και επιλέξτε 'Allow' (Να επιτρέπεται) για το μικρόφωνο.");
        }
        throw new Error("Δεν βρέθηκε μικρόφωνο ή είναι σε χρήση από άλλη εφαρμογή.");
      });

      // 2. Initialize and mandatory RESUME for Mac
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioCtx({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioCtx({ sampleRate: 24000 });

      await audioContextRef.current.resume();
      await outputAudioContextRef.current.resume();
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            const source = audioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              if (!isActive) return;
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Calculate real-time mic level for feedback
              let sum = 0;
              for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
              setMicLevel(Math.sqrt(sum / inputData.length) * 100);

              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) int16[i] = inputData[i] * 32768;
              const pcmBlob = { 
                data: encode(new Uint8Array(int16.buffer)), 
                mimeType: 'audio/pcm;rate=16000' 
              };
              sessionPromise.then(s => s.sendRealtimeInput({ media: pcmBlob }));
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current!.destination);
            setIsActive(true);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.interrupted) stopBotAudio();

            if (message.serverContent?.inputTranscription) {
              const txt = message.serverContent.inputTranscription.text;
              if (txt && txt !== lastInputTextRef.current) {
                stopBotAudio();
                lastInputTextRef.current = txt;
              }
              setCurrentUserMsg(prev => prev + txt);
            }

            if (message.serverContent?.outputTranscription) {
              setCurrentBotMsg(prev => prev + message.serverContent!.outputTranscription!.text);
            }
            
            const grounding = message.serverContent?.groundingMetadata;
            if (grounding?.groundingChunks) {
              const pages: WhiteboardPage[] = grounding.groundingChunks
                .filter(c => c.web)
                .map(c => ({
                  id: `res-${Math.random().toString(36).substring(7)}`,
                  type: (c.web!.uri.toLowerCase().includes('pdf') || c.web!.uri.includes('researchgate')) ? 'manual' : 'web',
                  title: c.web!.title,
                  uri: c.web!.uri,
                  content: `Academic Source: ${c.web!.title}`
                } as WhiteboardPage));

              if (pages.length > 0) {
                setBoardPages(prev => {
                  const combined = [...pages, ...prev];
                  const unique = Array.from(new Map(combined.map(p => [p.uri, p])).values());
                  return unique.slice(0, 30);
                });
                if (pages[0].type === 'manual' && !activePageId) setActivePageId(pages[0].id);
              }
            }

            if (message.serverContent?.turnComplete) {
              if (currentBotMsg) setMessages(prev => [...prev, {role: 'bot', text: currentBotMsg}]);
              if (currentUserMsg) setMessages(prev => [...prev, {role: 'user', text: currentUserMsg}]);
              setCurrentBotMsg('');
              setCurrentUserMsg('');
              lastInputTextRef.current = '';
            }

            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              source.addEventListener('ended', () => sourcesRef.current.delete(source));
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }
          },
          onclose: () => setIsActive(false),
          onerror: (e) => {
            console.error("Live Session Error:", e);
            setError("Η σύνδεση διακόπηκε. Παρακαλώ δοκιμάστε ξανά.");
            setIsActive(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          inputAudioTranscription: {},
          tools: [{ googleSearch: {} }],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          systemInstruction: `Είσαι ο ScholarBot Professor. Μίλα πάντα Ελληνικά. Είσαι ειδικός στην εύρεση ακαδημαϊκών πηγών. Αν ο μαθητής μιλήσει ενώ μιλάς, σταμάτα αμέσως.`,
        },
      });
      sessionRef.current = await sessionPromise;
    } catch (err: any) {
      setError(err.message || "Αποτυχία σύνδεσης.");
      setIsActive(false);
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden p-4 gap-4 bg-[#0d0d0d]">
      {/* Interaction Column */}
      <div className="w-[340px] flex flex-col space-y-4 h-full shrink-0">
        <div className="flex-1 glass rounded-[2.5rem] flex flex-col shadow-3xl bg-black/40 border-white/10 overflow-hidden">
          <div className="p-7 border-b border-white/5 flex items-center justify-between bg-white/5">
            <div className="flex items-center gap-2.5">
              <div className={`w-3 h-3 rounded-full transition-all duration-500 ${isActive ? 'bg-green-500 shadow-[0_0_12px_green]' : 'bg-red-500 shadow-[0_0_8px_red]'}`}></div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Live Professor</span>
            </div>
            {!isActive ? (
              <GlassButton onClick={startSession} active className="bg-blue-600 px-7 py-2.5 shadow-xl shadow-blue-900/20">Connect</GlassButton>
            ) : (
              <GlassButton onClick={() => window.location.reload()} className="bg-white/5 hover:bg-red-500/20 text-red-400 px-7 py-2.5">Reset</GlassButton>
            )}
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
            {error && (
              <div className="p-5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-[12px] font-bold text-center leading-relaxed">
                {error}
              </div>
            )}
            
            {isActive && micLevel < 1 && !error && (
              <div className="p-3 text-[10px] text-blue-400 bg-blue-500/5 rounded-xl text-center font-bold uppercase tracking-widest animate-pulse">
                🎙️ Το μικρόφωνο είναι ανοιχτό - Μιλήστε τώρα
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-5 py-4 rounded-[1.5rem] text-[13px] leading-relaxed ${m.role === 'user' ? 'bg-blue-600/30 border border-blue-500/20 text-blue-50' : 'glass-dark text-gray-200 border border-white/5'}`}>
                  {m.text}
                </div>
              </div>
            ))}
            
            {(currentBotMsg || currentUserMsg) && (
              <div className="space-y-4">
                {currentBotMsg && <div className="flex justify-start"><div className="max-w-[85%] px-5 py-4 rounded-[1.5rem] glass-dark italic opacity-70 text-[13px] border border-blue-500/10">{currentBotMsg}</div></div>}
                {currentUserMsg && <div className="flex justify-end"><div className="max-w-[85%] px-5 py-4 rounded-[1.5rem] bg-blue-600/10 italic opacity-50 text-[13px]">{currentUserMsg}</div></div>}
              </div>
            )}
          </div>
          
          <div className="p-7 border-t border-white/5 bg-black/40">
            <div className="h-12 flex items-center justify-center gap-2">
              {isActive ? (
                Array.from({ length: 24 }).map((_, i) => (
                  <div key={i} className="v-bar" style={{ 
                    animationDelay: `${i * 0.04}s`, 
                    height: `${Math.max(4, micLevel * (0.5 + Math.random()))}px`,
                    background: i % 2 === 0 ? '#3b82f6' : '#60a5fa' 
                  }}></div>
                ))
              ) : (
                <div className="text-[10px] font-black text-gray-700 uppercase tracking-[0.4em]">Mic Standby</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Board - Multi-Source Academic Explorer */}
      <div className="flex-1 flex flex-col space-y-4 overflow-hidden">
        <div className="flex-1 glass-dark rounded-[3rem] border border-white/10 shadow-3xl flex flex-col overflow-hidden relative">
          <div className="h-full flex overflow-hidden">
            {/* Library Sidebar */}
            <div className="w-80 border-r border-white/5 flex flex-col bg-black/40 backdrop-blur-3xl shrink-0">
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/5">
                <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Library</h3>
                <span className="bg-blue-500 text-white text-[10px] font-black px-2.5 py-1 rounded-full">{boardPages.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {boardPages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center p-10 opacity-10 text-center">
                    <svg className="w-16 h-16 mb-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                    <p className="text-[11px] font-black tracking-widest uppercase">No Sources</p>
                  </div>
                ) : (
                  boardPages.map(page => (
                    <button 
                      key={page.id}
                      onClick={() => setActivePageId(page.id)}
                      className={`w-full text-left p-5 rounded-2xl transition-all duration-300 border ${activePageId === page.id ? 'bg-blue-600/20 border-blue-500/50 shadow-2xl' : 'hover:bg-white/5 border-transparent'}`}
                    >
                      <div className="flex items-center gap-2.5 mb-2">
                        <div className={`w-2 h-2 rounded-full ${page.type === 'manual' ? 'bg-purple-500 shadow-[0_0_10px_purple]' : 'bg-blue-400'}`}></div>
                        <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">{page.type === 'manual' ? 'ACADEMIC PDF' : 'SOURCE'}</span>
                      </div>
                      <p className="text-[12px] font-bold text-gray-200 line-clamp-2 leading-tight">{page.title}</p>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Content Previewer */}
            <div className="flex-1 flex flex-col bg-black/60 relative group">
              {!activePage ? (
                <div className="flex-1 flex flex-col items-center justify-center p-24 text-center">
                  <div className="w-32 h-32 rounded-full border border-white/5 flex items-center justify-center animate-pulse mb-8 bg-white/5">
                    <svg className="w-14 h-14 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 21l-8-4V7l8-4 8 4v10l-8 4z" /></svg>
                  </div>
                  <h2 className="text-2xl font-black uppercase tracking-[0.5em] text-white/10">Explorer</h2>
                  <p className="text-[12px] text-gray-600 mt-5 max-w-sm italic leading-relaxed">Ο καθηγητής ScholarBot αναζητά πηγές και τις εμφανίζει εδώ αυτόματα.</p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col overflow-hidden animate-in fade-in zoom-in duration-500">
                  <div className="px-8 py-5 border-b border-white/5 flex items-center justify-between bg-black/80 backdrop-blur-2xl">
                    <div className="flex items-center gap-4 overflow-hidden">
                      <div className="w-10 h-10 rounded-xl bg-blue-600/20 flex items-center justify-center text-blue-400 shrink-0 border border-blue-500/20">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                      </div>
                      <div className="overflow-hidden">
                        <span className="text-[11px] font-black text-white truncate uppercase tracking-[0.1em] block">{activePage.title}</span>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <a href={activePage.uri} target="_blank" rel="noreferrer" className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-[10px] font-black text-white uppercase tracking-widest flex items-center gap-2.5 transition-all shadow-lg">
                        Download PDF
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                      </a>
                    </div>
                  </div>

                  <div className="flex-1 bg-white relative overflow-hidden">
                    <iframe 
                      key={activePage.id}
                      src={getViewerUrl(activePage.uri!)} 
                      className="w-full h-full border-none opacity-0 animate-in fade-in duration-1000 fill-mode-forwards"
                      title="Academic Source Viewer"
                    />
                    <div className="absolute inset-0 pointer-events-none border-[20px] border-black/5 rounded-[3rem]"></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveTutor;
