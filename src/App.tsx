import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp, Loader2, Paperclip, X, FileText, Plus, ChevronDown, Check, Sparkles, Globe, Brain, PenTool, Compass, UserCircle, Menu, MessageSquare, Settings, History, RotateCcw, Copy, Trash2, Pin, Edit2, User, Type, AlertTriangle, Download, Sliders, MessageCircle, Search } from 'lucide-react';
import Markdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { chatWithAndreadStream, type ChatSettings } from './services/geminiService';
import { Part } from "@google/genai";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thought?: string;
  files?: { name: string; type: string }[];
}

interface Chat {
  id: string;
  title: string;
  messages: Message[];
  timestamp: number;
  isPinned?: boolean;
}

interface SelectedFile {
  file: File;
  base64: string;
}

const MODELS = ["Hika Vibe", "Heavenly !", "Obo Pro", "Geek !"];
const BEHAVIOURS = ["Normal", "Friend", "Professional", "Ruddy", "Teacher"] as const;

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [selectedModel, setSelectedModel] = useState(MODELS[0]);
  const [isModelSheetOpen, setIsModelSheetOpen] = useState(false);
  const [isToolsSheetOpen, setIsToolsSheetOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [contextMenuChatId, setContextMenuChatId] = useState<string | null>(null);
  const [isRenamingChatId, setIsRenamingChatId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const [userName, setUserName] = useState(() => localStorage.getItem('andread_user_name') || 'User');
  const [fontSize, setFontSize] = useState(() => localStorage.getItem('andread_font_size') || 'normal');
  const [theme, setTheme] = useState(() => localStorage.getItem('andread_theme') || 'dark');
  const [autoTitle, setAutoTitle] = useState(() => localStorage.getItem('andread_auto_title') !== 'false');
  const [customInstructions, setCustomInstructions] = useState(() => localStorage.getItem('andread_custom_instructions') || '');
  const [temperature, setTemperature] = useState(() => Number(localStorage.getItem('andread_temperature')) || 0.7);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [settings, setSettings] = useState<ChatSettings>({
    deepThinking: false,
    webSearch: false,
    creative: false,
    guide: false,
    behaviour: 'Normal'
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load chats from localStorage
  useEffect(() => {
    const savedChats = localStorage.getItem('andread_chats');
    if (savedChats) {
      try {
        const parsed = JSON.parse(savedChats);
        setChats(parsed);
      } catch (e) {
        console.error('Failed to parse chats', e);
      }
    }
  }, []);

  // Save chats to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('andread_chats', JSON.stringify(chats));
  }, [chats]);

  // Update current chat messages when they change
  useEffect(() => {
    if (currentChatId && messages.length > 0) {
      setChats(prev => prev.map(chat => 
        chat.id === currentChatId 
          ? { 
              ...chat, 
              messages, 
              title: autoTitle && chat.title === 'New Chat' && messages.length > 0 
                ? messages[0].content.slice(0, 30) || 'New Chat' 
                : chat.title 
            } 
          : chat
      ));
    }
  }, [messages, currentChatId, autoTitle]);

  // Save user name to localStorage
  useEffect(() => {
    localStorage.setItem('andread_user_name', userName);
  }, [userName]);

  // Save font size to localStorage
  useEffect(() => {
    localStorage.setItem('andread_font_size', fontSize);
  }, [fontSize]);

  // Save theme to localStorage
  useEffect(() => {
    localStorage.setItem('andread_theme', theme);
    document.documentElement.classList.remove('light-theme', 'oled-theme');
    if (theme === 'light') {
      document.documentElement.classList.add('light-theme');
    } else if (theme === 'oled') {
      document.documentElement.classList.add('oled-theme');
    }
  }, [theme]);

  // Save auto-title to localStorage
  useEffect(() => {
    localStorage.setItem('andread_auto_title', autoTitle.toString());
  }, [autoTitle]);

  // Save custom instructions to localStorage
  useEffect(() => {
    localStorage.setItem('andread_custom_instructions', customInstructions);
  }, [customInstructions]);

  // Save temperature to localStorage
  useEffect(() => {
    localStorage.setItem('andread_temperature', temperature.toString());
  }, [temperature]);

  // Real-time suggestions logic
  useEffect(() => {
    const timer = setTimeout(() => {
      if (input.trim().length > 2) {
        // Mock suggestions based on common search patterns
        const mockSuggestions = [
          `How to ${input.trim()}?`,
          `What is ${input.trim()}?`,
          `Explain ${input.trim()} in simple terms`,
          `Best ways to ${input.trim()}`,
          `${input.trim()} vs alternatives`
        ];
        setSuggestions(mockSuggestions);
        setShowSuggestions(true);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [input]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles: SelectedFile[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const base64 = await fileToBase64(file);
      newFiles.push({ file, base64 });
    }
    setSelectedFiles((prev) => [...prev, ...newFiles]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve(base64String);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleNewChat = () => {
    // If current chat is already empty, just close sidebar and return
    if (messages.length === 0 && currentChatId) {
      setIsSidebarOpen(false);
      return;
    }

    const newChat: Chat = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      timestamp: Date.now()
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
    setMessages([]);
    setInput('');
    setSelectedFiles([]);
    setIsLoading(false);
    setIsSidebarOpen(false);
  };

  const handleSelectChat = (chat: Chat) => {
    if (contextMenuChatId || isRenamingChatId) return;
    setCurrentChatId(chat.id);
    setMessages(chat.messages);
    setIsSidebarOpen(false);
  };

  const handleDeleteChat = (e: React.MouseEvent | React.TouchEvent, chatId: string) => {
    e.stopPropagation();
    setChats(prev => prev.filter(c => c.id !== chatId));
    if (currentChatId === chatId) {
      setCurrentChatId(null);
      setMessages([]);
    }
    setContextMenuChatId(null);
  };

  const handlePinChat = (e: React.MouseEvent | React.TouchEvent, chatId: string) => {
    e.stopPropagation();
    setChats(prev => prev.map(c => 
      c.id === chatId ? { ...c, isPinned: !c.isPinned } : c
    ));
    setContextMenuChatId(null);
  };

  const handleStartRename = (e: React.MouseEvent | React.TouchEvent, chat: Chat) => {
    e.stopPropagation();
    setIsRenamingChatId(chat.id);
    setRenameValue(chat.title);
    setContextMenuChatId(null);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRenamingChatId && renameValue.trim()) {
      setChats(prev => prev.map(c => 
        c.id === isRenamingChatId ? { ...c, title: renameValue.trim() } : c
      ));
      setIsRenamingChatId(null);
      setRenameValue('');
    }
  };

  const handleLongPressStart = (chatId: string) => {
    longPressTimer.current = setTimeout(() => {
      setContextMenuChatId(chatId);
    }, 500);
  };

  const handleLongPressEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }
  };

  const handleClearHistory = () => {
    if (confirm('Are you sure you want to clear all chat history? This cannot be undone.')) {
      setChats([]);
      setMessages([]);
      setCurrentChatId(null);
      localStorage.removeItem('andread_chats');
      setIsSettingsOpen(false);
    }
  };
  const handleExportData = () => {
    const data = JSON.stringify(chats, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `andread_chats_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = (message: Message) => {
    const textToCopy = message.thought 
      ? `Thought Process:\n${message.thought}\n\nResponse:\n${message.content}`
      : message.content;
    navigator.clipboard.writeText(textToCopy);
  };

  const handleRegenerate = async () => {
    if (messages.length < 2 || isLoading) return;
    
    // Find the last user message
    const lastUserMessageIndex = [...messages].reverse().findIndex(m => m.role === 'user');
    if (lastUserMessageIndex === -1) return;
    
    const actualIndex = messages.length - 1 - lastUserMessageIndex;
    const userMessage = messages[actualIndex];
    
    // Remove all messages after the last user message
    const newMessages = messages.slice(0, actualIndex + 1);
    setMessages(newMessages);
    
    // Re-trigger submit with the last user message's content
    // We need to simulate the submit logic
    setIsLoading(true);
    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      thought: '',
    };
    
    setMessages((prev) => [...prev, assistantMessage]);

    try {
      const history = newMessages.slice(0, -1).map(m => ({
        role: m.role === 'user' ? 'user' as const : 'model' as const,
        parts: [{ text: m.content }] as Part[]
      }));
      
      const parts: Part[] = [{ text: userMessage.content }];
      
      // If there were files, we'd need to handle them, but for simplicity we'll just use text for now
      // or we could store base64 in the message object if we really wanted to support regeneration with files.
      // For now, let's just use the text content.

      const stream = chatWithAndreadStream(parts, history, {
        ...settings,
        customInstructions,
        temperature
      });
      
      let fullContent = '';
      let fullThought = '';

      for await (const chunk of stream) {
        if (chunk.type === 'thought') {
          fullThought += chunk.content;
        } else {
          fullContent += chunk.content;
        }

        setMessages((prev) => prev.map(m => 
          m.id === assistantMessageId 
            ? { ...m, content: fullContent, thought: fullThought }
            : m
        ));
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) => prev.map(m => 
        m.id === assistantMessageId 
          ? { ...m, content: 'I encountered an error while processing your request. Please try again.' }
          : m
      ));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && selectedFiles.length === 0) || isLoading) return;

    // Create a new chat if none exists
    let activeChatId = currentChatId;
    if (!activeChatId) {
      const newChat: Chat = {
        id: Date.now().toString(),
        title: input.slice(0, 30) || 'New Chat',
        messages: [],
        timestamp: Date.now()
      };
      setChats(prev => [newChat, ...prev]);
      setCurrentChatId(newChat.id);
      activeChatId = newChat.id;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      files: selectedFiles.map(f => ({ name: f.file.name, type: f.file.type })),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input;
    const currentFiles = [...selectedFiles];
    
    setInput('');
    setSelectedFiles([]);
    setIsLoading(true);

    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      thought: '',
    };
    
    setMessages((prev) => [...prev, assistantMessage]);

    try {
      const history = messages.map(m => ({
        role: m.role === 'user' ? 'user' as const : 'model' as const,
        parts: [{ text: m.content }] as Part[]
      }));
      
      const parts: Part[] = [];
      if (currentInput.trim()) {
        parts.push({ text: currentInput });
      }
      
      currentFiles.forEach(f => {
        parts.push({
          inlineData: {
            mimeType: f.file.type || 'application/octet-stream',
            data: f.base64
          }
        });
      });

      const stream = chatWithAndreadStream(parts, history, {
        ...settings,
        customInstructions,
        temperature
      });
      
      let fullContent = '';
      let fullThought = '';

      for await (const chunk of stream) {
        if (chunk.type === 'thought') {
          fullThought += chunk.content;
        } else {
          fullContent += chunk.content;
        }

        setMessages((prev) => prev.map(m => 
          m.id === assistantMessageId 
            ? { ...m, content: fullContent, thought: fullThought }
            : m
        ));
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) => prev.map(m => 
        m.id === assistantMessageId 
          ? { ...m, content: 'I encountered an error while processing your request. Please try again.' }
          : m
      ));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-[#131314] text-[#e5e5e5] font-sans selection:bg-white/10 relative overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            {/* Backdrop for mobile */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="absolute inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm"
            />
            {/* Sidebar Content */}
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute md:relative left-0 top-0 bottom-0 w-72 bg-[#1e1e1e] border-r border-white/10 z-50 flex flex-col p-6"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                    <Sparkles size={18} />
                  </div>
                  Andread
                </div>
                <button 
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-2 hover:bg-white/5 rounded-xl transition-all md:hidden"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto">
                <nav className="space-y-1">
                  <button
                    onClick={handleNewChat}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm font-medium",
                      !currentChatId 
                        ? "bg-white/10 text-white" 
                        : "text-white/40 hover:bg-white/5 hover:text-white/60"
                    )}
                  >
                    <MessageSquare size={18} />
                    New Chat
                  </button>
                </nav>

                <div className="pt-6 border-t border-white/5">
                  <h3 className="text-[10px] uppercase tracking-widest text-white/20 font-bold mb-4 px-4">History</h3>
                  <div className="space-y-1">
                    {chats.length === 0 ? (
                      <div className="px-4 py-2 text-xs text-white/30 italic">No recent chats</div>
                    ) : (
                      [...chats].sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0)).map((chat) => (
                        <div
                          key={chat.id}
                          onClick={() => handleSelectChat(chat)}
                          onMouseDown={() => handleLongPressStart(chat.id)}
                          onMouseUp={handleLongPressEnd}
                          onMouseLeave={handleLongPressEnd}
                          onTouchStart={() => handleLongPressStart(chat.id)}
                          onTouchEnd={handleLongPressEnd}
                          className={cn(
                            "group w-full flex flex-col gap-1 px-4 py-3 rounded-xl transition-all text-sm font-medium cursor-pointer relative",
                            currentChatId === chat.id 
                              ? "bg-white/10 text-white" 
                              : "text-white/40 hover:bg-white/5 hover:text-white/60"
                          )}
                        >
                          <div className="flex items-center justify-between gap-3 w-full">
                            <div className="flex items-center gap-3 truncate flex-1">
                              {chat.isPinned ? (
                                <Pin size={14} className="shrink-0 text-white/60 rotate-45" />
                              ) : (
                                <MessageSquare size={16} className="shrink-0 opacity-40" />
                              )}
                              
                              {isRenamingChatId === chat.id ? (
                                <form onSubmit={handleSaveRename} className="flex-1" onClick={e => e.stopPropagation()}>
                                  <input
                                    autoFocus
                                    value={renameValue}
                                    onChange={e => setRenameValue(e.target.value)}
                                    onBlur={() => setIsRenamingChatId(null)}
                                    className="w-full bg-white/10 border border-white/20 rounded px-2 py-0.5 text-xs text-white focus:outline-none"
                                  />
                                </form>
                              ) : (
                                <span className="truncate">{chat.title}</span>
                              )}
                            </div>
                            
                            {!contextMenuChatId && !isRenamingChatId && (
                              <button 
                                onClick={(e) => handleDeleteChat(e, chat.id)}
                                className="p-1 opacity-0 group-hover:opacity-100 hover:bg-white/10 rounded-lg transition-all text-white/20 hover:text-white/60"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>

                          <AnimatePresence>
                            {contextMenuChatId === chat.id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 5 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 5 }}
                                className="absolute left-0 right-0 top-full mt-1 z-[60] bg-[#2a2a2a] border border-white/10 rounded-xl p-1 shadow-xl flex items-center justify-around"
                                onClick={e => e.stopPropagation()}
                              >
                                <button
                                  onClick={(e) => handleStartRename(e, chat)}
                                  className="flex-1 flex flex-col items-center gap-1 p-2 hover:bg-white/5 rounded-lg text-[10px] text-white/60 hover:text-white transition-colors"
                                >
                                  <Edit2 size={14} />
                                  Rename
                                </button>
                                <button
                                  onClick={(e) => handlePinChat(e, chat.id)}
                                  className="flex-1 flex flex-col items-center gap-1 p-2 hover:bg-white/5 rounded-lg text-[10px] text-white/60 hover:text-white transition-colors"
                                >
                                  <Pin size={14} className={chat.isPinned ? "text-white" : ""} />
                                  {chat.isPinned ? 'Unpin' : 'Pin'}
                                </button>
                                <button
                                  onClick={(e) => handleDeleteChat(e, chat.id)}
                                  className="flex-1 flex flex-col items-center gap-1 p-2 hover:bg-white/5 rounded-lg text-[10px] text-red-400/60 hover:text-red-400 transition-colors"
                                >
                                  <Trash2 size={14} />
                                  Delete
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); setContextMenuChatId(null); }}
                                  className="absolute -top-2 -right-2 w-5 h-5 bg-[#3a3a3a] border border-white/10 rounded-full flex items-center justify-center text-white/40 hover:text-white"
                                >
                                  <X size={10} />
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-white/5">
                <button 
                  onClick={() => {
                    setIsSettingsOpen(true);
                    setIsSidebarOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-white/40 hover:bg-white/5 hover:text-white/60 transition-all text-sm font-medium"
                >
                  <Settings size={18} />
                  Settings
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {/* Menu Button - Upper Left */}
        <div className="absolute top-6 left-6 z-10">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 rounded-xl bg-white/5 text-white border border-white/10 hover:bg-white/10 transition-all flex items-center gap-2 text-xs font-medium"
            title="Menu"
          >
            <Menu size={18} />
          </button>
        </div>

        {/* Model Selection - Upper Center */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-10">
        <button
          onClick={() => setIsModelSheetOpen(true)}
          className="px-4 py-2 rounded-xl bg-white/5 text-white border border-white/10 hover:bg-white/10 transition-all flex items-center gap-2 text-xs font-medium"
        >
          {selectedModel}
          <ChevronDown size={14} className="opacity-40" />
        </button>
      </div>

      {/* New Chat Button - Upper Right */}
      <div className="absolute top-6 right-6 z-10">
        <button
          onClick={handleNewChat}
          className="p-2 rounded-xl bg-white/5 text-white border border-white/10 hover:bg-white/10 transition-all flex items-center gap-2 text-xs font-medium"
          title="New Chat"
        >
          <Plus size={18} />
        </button>
      </div>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto px-4 md:px-6 pt-20">
        <div className="max-w-2xl ml-auto py-8">
          {messages.length > 0 && (
            <div className="space-y-12">
              <AnimatePresence mode="popLayout">
                {messages.map((message) => (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1 } }}
                    transition={{ 
                      duration: 0.2, 
                      ease: [0.23, 1, 0.32, 1] // Fast, smooth cubic-bezier
                    }}
                    className={cn(
                      "flex flex-col",
                      message.role === 'user' ? "items-end" : "items-start"
                    )}
                  >
                    {message.files && message.files.length > 0 && (
                      <div className={cn(
                        "flex flex-wrap gap-2 mb-2",
                        message.role === 'user' ? "justify-end" : "justify-start"
                      )}>
                        {message.files.map((file, i) => (
                          <div key={i} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white/60">
                            <FileText size={14} />
                            <span>{file.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className={cn(
                      "markdown-body max-w-[85%]",
                      message.role === 'user' 
                        ? "bg-[#2f2f2f] border border-white/5 px-4 py-3 rounded-2xl rounded-tr-none text-white shadow-sm" 
                        : "text-left text-[#e5e5e5] px-2",
                      fontSize === 'small' ? 'text-xs' : fontSize === 'large' ? 'text-lg' : 'text-base'
                    )}>
                      {message.thought && (
                        <div className="mb-6 group">
                          <details className="open:mb-4" open>
                            <summary className="list-none cursor-pointer flex items-center gap-2 text-[10px] uppercase tracking-widest text-white/30 font-bold hover:text-white/50 transition-colors">
                              <div className="w-5 h-5 rounded-full bg-white/5 flex items-center justify-center">
                                <Brain size={10} />
                              </div>
                              Thought Process
                              <ChevronDown size={10} className="opacity-40 group-open:rotate-180 transition-transform" />
                            </summary>
                            <div className="mt-3 text-sm text-white/40 italic leading-relaxed border-l border-white/10 pl-4 py-1 relative">
                              <Markdown>{message.thought}</Markdown>
                              {isLoading && message.id === messages[messages.length - 1].id && !message.content && (
                                <span className="inline-block w-1.5 h-3.5 ml-1 bg-white/20 animate-pulse align-middle" />
                              )}
                            </div>
                          </details>
                        </div>
                      )}
                      <div className="text-[#e5e5e5] leading-relaxed relative">
                        <Markdown>{message.content}</Markdown>
                        {isLoading && message.id === messages[messages.length - 1].id && message.content && (
                          <span className="inline-block w-1.5 h-4 ml-1 bg-white/40 animate-pulse align-middle" />
                        )}
                      </div>
                      
                      {message.role === 'assistant' && !isLoading && (
                        <div className="flex items-center gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => handleCopy(message)}
                            className="p-1.5 rounded-lg hover:bg-white/5 text-white/30 hover:text-white/60 transition-all"
                            title="Copy response"
                          >
                            <Copy size={14} />
                          </button>
                          {message.id === messages[messages.length - 1].id && (
                            <button 
                              onClick={handleRegenerate}
                              className="p-1.5 rounded-lg hover:bg-white/5 text-white/30 hover:text-white/60 transition-all"
                              title="Regenerate response"
                            >
                              <RotateCcw size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {isLoading && !messages[messages.length - 1]?.content && !messages[messages.length - 1]?.thought && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-start"
                >
                  <div className="flex items-center h-8">
                    <Loader2 size={16} className="animate-spin opacity-40" />
                  </div>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </main>

      {/* Input Area - No header/footer, just the search bar at the bottom */}
      <div className="p-6 md:pb-12">
        <div className="max-w-2xl ml-auto relative">
          {/* Real-time Suggestions */}
          <AnimatePresence>
            {showSuggestions && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute bottom-full left-0 right-0 mb-4 bg-[#1e1e1e] border border-white/10 rounded-2xl overflow-hidden shadow-2xl z-30"
              >
                <div className="p-3 border-b border-white/5 flex items-center gap-2 text-[10px] uppercase tracking-widest text-white/20 font-bold">
                  <Search size={10} />
                  Suggestions
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setInput(s);
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-white/60 hover:bg-white/5 hover:text-white transition-all flex items-center gap-3"
                    >
                      <ArrowUp size={14} className="rotate-45 opacity-20" />
                      {s}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* File Previews */}
          <AnimatePresence>
            {selectedFiles.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="flex flex-wrap gap-2 mb-3"
              >
                {selectedFiles.map((f, i) => (
                  <div key={i} className="group relative flex items-center gap-2 bg-white/10 border border-white/10 rounded-xl px-3 py-2 text-xs text-white/80">
                    <FileText size={14} />
                    <span className="max-w-[150px] truncate">{f.file.name}</span>
                    <button 
                      onClick={() => removeFile(i)}
                      className="p-1 hover:bg-white/10 rounded-full transition-colors"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Message..."
              style={{ height: '130px' }}
              className="w-full bg-[#1e1e1e] text-white rounded-2xl px-6 py-4 pb-14 pr-14 border border-white/10 focus:outline-none focus:ring-1 focus:ring-white/20 transition-all resize-none placeholder:text-white/20"
            />
            
            {/* File Upload Button - Lower Left */}
            <div className="absolute left-4 bottom-4 flex items-center gap-2">
              <input 
                type="file" 
                multiple 
                className="hidden" 
                ref={fileInputRef}
                onChange={handleFileSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-xl bg-white/5 text-white border border-white/10 hover:bg-white/10 transition-all"
                title="Attach Files"
              >
                <Paperclip size={20} />
              </button>
              <button
                type="button"
                onClick={() => setIsToolsSheetOpen(true)}
                className={cn(
                  "p-2 rounded-xl border transition-all flex items-center gap-2",
                  (settings.deepThinking || settings.webSearch || settings.creative || settings.guide || settings.behaviour !== 'Normal')
                    ? "bg-white/10 text-white border-white/20"
                    : "bg-white/5 text-white border-white/10 hover:bg-white/10"
                )}
                title="AI Tools & Behaviour"
              >
                <Sparkles size={20} />
              </button>
            </div>

            {/* Send Button - Lower Right */}
            <button
              type="submit"
              disabled={(!input.trim() && selectedFiles.length === 0) || isLoading}
              className="absolute right-4 bottom-4 p-2 rounded-xl bg-white/5 text-white border border-white/10 hover:bg-white/10 disabled:opacity-5 disabled:cursor-not-allowed transition-all"
            >
              <ArrowUp size={20} />
            </button>
          </form>
        </div>
      </div>
    </div>

      {/* Model Selection Sheet (Bottom Sheet) */}
      <AnimatePresence>
        {isModelSheetOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModelSheetOpen(false)}
              className="absolute inset-0 bg-black/60 z-40 backdrop-blur-sm"
            />
            {/* Sheet */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute bottom-0 left-0 right-0 h-[50vh] bg-[#1e1e1e] border-t border-white/10 rounded-t-[32px] z-50 p-8 flex flex-col"
            >
              <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8" />
              <div className="flex-1 overflow-y-auto">
                <div className="max-w-md mx-auto space-y-2">
                  <h2 className="text-lg font-semibold mb-6 px-2">Select Model</h2>
                  {MODELS.map((model) => (
                    <button
                      key={model}
                      onClick={() => {
                        setSelectedModel(model);
                        setIsModelSheetOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between p-4 rounded-2xl transition-all",
                        selectedModel === model 
                          ? "bg-white/10 text-white" 
                          : "hover:bg-white/5 text-white/60"
                      )}
                    >
                      <span className="font-medium">{model}</span>
                      {selectedModel === model && <Check size={18} className="text-white" />}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Settings Sheet */}
      <AnimatePresence>
        {isSettingsOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSettingsOpen(false)}
              className="absolute inset-0 bg-black/60 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, x: "100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute inset-0 bg-[#131314] z-50 flex flex-col"
            >
              <div className="flex items-center justify-between p-6 border-b border-white/5">
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setIsSettingsOpen(false)}
                    className="p-2 hover:bg-white/5 rounded-xl transition-colors"
                  >
                    <ChevronDown className="rotate-90" size={24} />
                  </button>
                  <h2 className="text-xl font-bold text-white">Settings</h2>
                </div>
                <div className="text-[10px] text-white/20 uppercase tracking-widest font-bold">Andread AI v1.3.0</div>
              </div>

              <div className="flex-1 overflow-y-auto">
                <div className="max-w-2xl mx-auto p-8 space-y-12 pb-24">
                  {/* Profile Section */}
                  <section className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                      <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
                        <User size={18} />
                      </div>
                      <h3 className="text-sm font-bold text-white uppercase tracking-widest">Profile</h3>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-6">
                      <div className="space-y-3">
                        <label className="text-sm font-medium text-white/60 ml-1">Display Name</label>
                        <input 
                          type="text"
                          value={userName}
                          onChange={(e) => setUserName(e.target.value)}
                          placeholder="What should I call you?"
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/10"
                        />
                      </div>
                    </div>
                  </section>

                  {/* AI Configuration Section */}
                  <section className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                      <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400">
                        <Sliders size={18} />
                      </div>
                      <h3 className="text-sm font-bold text-white uppercase tracking-widest">AI Configuration</h3>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-8">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between ml-1">
                          <label className="text-sm font-medium text-white/60">Custom Instructions</label>
                          <span className="text-[10px] text-white/20 uppercase font-bold">System Prompt</span>
                        </div>
                        <textarea 
                          value={customInstructions}
                          onChange={(e) => setCustomInstructions(e.target.value)}
                          placeholder="Example: 'You are a professional software engineer. Keep responses concise and use technical terms.'"
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-1 focus:ring-white/20 transition-all resize-none h-32 placeholder:text-white/10 text-sm leading-relaxed"
                        />
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-center justify-between ml-1">
                          <label className="text-sm font-medium text-white/60">Creativity (Temperature)</label>
                          <span className="text-xs font-mono text-white/40">{temperature.toFixed(1)}</span>
                        </div>
                        <input 
                          type="range"
                          min="0"
                          max="1"
                          step="0.1"
                          value={temperature}
                          onChange={(e) => setTemperature(Number(e.target.value))}
                          className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                        />
                        <div className="flex justify-between text-[10px] text-white/20 uppercase font-bold px-1">
                          <span>Precise</span>
                          <span>Balanced</span>
                          <span>Creative</span>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Appearance Section */}
                  <section className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                        <Type size={18} />
                      </div>
                      <h3 className="text-sm font-bold text-white uppercase tracking-widest">Appearance</h3>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-8">
                      <div className="space-y-3">
                        <label className="text-sm font-medium text-white/60 ml-1">Theme</label>
                        <div className="grid grid-cols-3 gap-3">
                          {['dark', 'light', 'oled'].map((t) => (
                            <button
                              key={t}
                              onClick={() => setTheme(t)}
                              className={cn(
                                "py-3 rounded-2xl border transition-all text-xs capitalize font-medium",
                                theme === t 
                                  ? "bg-white/10 border-white/20 text-white shadow-lg" 
                                  : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10"
                              )}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="text-sm font-medium text-white/60 ml-1">Font Size</label>
                        <div className="grid grid-cols-3 gap-3">
                          {['small', 'normal', 'large'].map((size) => (
                            <button
                              key={size}
                              onClick={() => setFontSize(size)}
                              className={cn(
                                "py-3 rounded-2xl border transition-all text-xs capitalize font-medium",
                                fontSize === size 
                                  ? "bg-white/10 border-white/20 text-white shadow-lg" 
                                  : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10"
                              )}
                            >
                              {size}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Chat Settings Section */}
                  <section className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                      <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-400">
                        <MessageCircle size={18} />
                      </div>
                      <h3 className="text-sm font-bold text-white uppercase tracking-widest">Chat Experience</h3>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4">
                      <div className="flex items-center justify-between p-2">
                        <div className="space-y-1">
                          <label className="text-sm text-white font-bold">Auto-Title Chats</label>
                          <p className="text-xs text-white/30">Automatically rename new chats based on content</p>
                        </div>
                        <button 
                          onClick={() => setAutoTitle(!autoTitle)}
                          className={cn(
                            "w-12 h-6 rounded-full transition-all relative",
                            autoTitle ? "bg-white/20" : "bg-white/5 border border-white/10"
                          )}
                        >
                          <div className={cn(
                            "absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-md",
                            autoTitle ? "right-1" : "left-1 opacity-20"
                          )} />
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Data & Backup Section */}
                  <section className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                      <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                        <Download size={18} />
                      </div>
                      <h3 className="text-sm font-bold text-white uppercase tracking-widest">Data & Backup</h3>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4">
                      <button 
                        onClick={handleExportData}
                        className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all group"
                      >
                        <div className="flex items-center gap-3">
                          <Download size={18} className="text-white/40 group-hover:text-white transition-colors" />
                          <span className="text-sm font-medium text-white/60 group-hover:text-white">Export Chat History</span>
                        </div>
                        <span className="text-[10px] text-white/20 uppercase font-bold">JSON</span>
                      </button>
                    </div>
                  </section>

                  {/* Danger Zone Section */}
                  <section className="space-y-6">
                    <div className="flex items-center gap-3 px-2">
                      <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400">
                        <AlertTriangle size={18} />
                      </div>
                      <h3 className="text-sm font-bold text-red-400 uppercase tracking-widest">Danger Zone</h3>
                    </div>
                    <div className="bg-red-500/5 border border-red-500/10 rounded-3xl p-6">
                      <button 
                        onClick={handleClearHistory}
                        className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all text-sm font-bold"
                      >
                        <Trash2 size={20} />
                        Clear All History
                      </button>
                    </div>
                  </section>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Tools & Behaviour Sheet */}
      <AnimatePresence>
        {isToolsSheetOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsToolsSheetOpen(false)}
              className="absolute inset-0 bg-black/60 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute bottom-0 left-0 right-0 h-[65vh] bg-[#1e1e1e] border-t border-white/10 rounded-t-[32px] z-50 p-8 flex flex-col"
            >
              <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8" />
              <div className="flex-1 overflow-y-auto">
                <div className="max-w-md mx-auto space-y-8 pb-12">
                  {/* Tools Section */}
                  <section>
                    <h2 className="text-lg font-semibold mb-4 px-2">AI Tools</h2>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { id: 'deepThinking', label: 'Deep Thinking', icon: Brain, desc: 'Like DeepSeek AI' },
                        { id: 'webSearch', label: 'Web Search', icon: Globe, desc: 'Browse the web' },
                        { id: 'creative', label: 'Creative', icon: PenTool, desc: 'Imaginative responses' },
                        { id: 'guide', label: 'Guide', icon: Compass, desc: 'Step-by-step help' },
                      ].map((tool) => (
                        <button
                          key={tool.id}
                          onClick={() => setSettings(s => ({ ...s, [tool.id]: !s[tool.id as keyof ChatSettings] }))}
                          className={cn(
                            "flex flex-col items-start p-4 rounded-2xl transition-all border",
                            settings[tool.id as keyof ChatSettings] === true
                              ? "bg-white/10 border-white/20 text-white"
                              : "bg-white/5 border-white/5 text-white/60 hover:bg-white/10"
                          )}
                        >
                          <tool.icon size={20} className="mb-2" />
                          <span className="font-medium text-sm">{tool.label}</span>
                          <span className="text-[10px] opacity-40">{tool.desc}</span>
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* Behaviour Section */}
                  <section>
                    <h2 className="text-lg font-semibold mb-4 px-2 flex items-center gap-2">
                      <UserCircle size={20} />
                      Behaviour
                    </h2>
                    <div className="space-y-2">
                      {BEHAVIOURS.map((b) => (
                        <button
                          key={b}
                          onClick={() => setSettings(s => ({ ...s, behaviour: b }))}
                          className={cn(
                            "w-full flex items-center justify-between p-4 rounded-2xl transition-all border",
                            settings.behaviour === b
                              ? "bg-white/10 border-white/20 text-white"
                              : "bg-white/5 border-white/5 text-white/60 hover:bg-white/10"
                          )}
                        >
                          <span className="font-medium">{b}</span>
                          {settings.behaviour === b && <Check size={18} />}
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
