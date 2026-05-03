/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useMemo } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { onAuthStateChanged, User, signOut, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { collection, query, getDocs, limit, orderBy } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { LogIn, LogOut, PenSquare, User as UserIcon, Home as HomeIcon, Search, Menu, X, ArrowUpRight, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';

// Pages (to be implemented)
import HomePage from './pages/HomePage';
import ArticleView from './pages/ArticleView';
import EditorPage from './pages/EditorPage';
import ProfilePage from './pages/ProfilePage';
import SearchPage from './pages/SearchPage';

function Navbar({ user }: { user: User | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<{id: string, title: string}[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchSearchCache() {
      try {
        const q = query(collection(db, 'articles'), orderBy('createdAt', 'desc'), limit(100));
        const snap = await getDocs(q);
        const titles = snap.docs.map(doc => ({
          id: doc.id,
          title: doc.data().title
        }));
        setSuggestions(titles);
      } catch (error) {
        console.error("Search cache error", error);
      }
    }
    fetchSearchCache();
  }, []);

  const filteredSuggestions = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return suggestions
      .filter(s => s.title.toLowerCase().includes(searchQuery.toLowerCase()))
      .slice(0, 5);
  }, [searchQuery, suggestions]);

  const handleLogin = async () => {
    setLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      // If we're on the landing page, take them to the editor to start writing
      if (window.location.pathname === '/') {
        navigate('/create');
      }
    } catch (error: any) {
      console.error("Login failed", error);
      if (error.code === 'auth/auth-domain-config-required' || error.code === 'auth/unauthorized-domain') {
        alert("خطأ: يجب إضافة رابط الموقع الحالي إلى 'النطاقات المصرح بها' في إعدادات Firebase Authentication.\n\nالرابط: " + window.location.origin);
      } else if (error.code === 'auth/invalid-api-key') {
        alert("خطأ: مفتاح API الخاص بـ Firebase غير صحيح أو لا يسمح بعمليات تسجيل الدخول.");
      } else {
        alert("فشل تسجيل الدخول: " + error.message);
      }
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setShowSuggestions(false);
      setIsOpen(false);
    }
  };

  const handleSuggestionClick = (id: string) => {
    navigate(`/article/${id}`);
    setSearchQuery('');
    setShowSuggestions(false);
    setIsOpen(false);
  };

  return (
    <nav dir="rtl" className="sticky top-0 z-50 w-full border-b border-gray-100 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-8">
        <div className="flex items-center gap-8">
          <Link id="logo-link" to="/" className="flex items-center gap-2 text-2xl font-bold tracking-tight text-gray-900 shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-white">
              <PenSquare size={24} />
            </div>
            <span className="hidden sm:inline">منصة مقالاتي</span>
          </Link>

          {/* Search Input Desktop */}
          <div className="hidden lg:relative lg:flex lg:items-center">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                placeholder="ابحث عن مقالات..."
                value={searchQuery}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 rounded-full bg-gray-100 px-10 py-2 text-sm outline-none transition-all focus:bg-white focus:ring-2 focus:ring-black/5"
              />
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              
              <AnimatePresence>
                {showSuggestions && filteredSuggestions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute right-0 top-full mt-2 w-80 overflow-hidden rounded-2xl border border-gray-100 bg-white p-2 shadow-2xl"
                  >
                    {filteredSuggestions.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => handleSuggestionClick(s.id)}
                        className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-right text-sm hover:bg-gray-50 transition-colors"
                      >
                        <span className="font-medium line-clamp-1">{s.title}</span>
                        <ArrowUpRight size={14} className="text-gray-300" />
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </div>
        </div>

        {/* Desktop Nav */}
        <div className="hidden items-center gap-8 md:flex">
          <Link id="nav-home" to="/" className="text-gray-600 hover:text-black transition-colors">الرئيسية</Link>
          <Link id="nav-search" to="/search" className="text-gray-600 hover:text-black transition-colors">استكشف</Link>
          {user && (
            <>
              <Link id="nav-create" to="/create" className="flex items-center gap-2 text-gray-600 hover:text-black transition-colors">
                <PenSquare size={18} />
                <span>اكتب</span>
              </Link>
              <Link id="nav-profile" to="/profile" className="flex items-center gap-2 text-gray-600 hover:text-black transition-colors">
                <UserIcon size={18} />
                <span>حسابي</span>
              </Link>
            </>
          )}
          
          <div className="h-6 w-px bg-gray-100" />

          {user ? (
            <button
              id="logout-btn"
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-full border border-gray-200 px-5 py-2 text-sm font-medium transition-all hover:bg-gray-50"
            >
              <LogOut size={16} />
              <span>خروج</span>
            </button>
          ) : (
            <button
              id="login-btn"
              onClick={handleLogin}
              disabled={loggingIn}
              className="flex items-center gap-2 rounded-full bg-black px-6 py-2 text-sm font-medium text-white transition-all hover:bg-gray-800 disabled:opacity-50"
            >
              {loggingIn ? <Loader2 className="animate-spin" size={16} /> : <LogIn size={16} />}
              <span>{loggingIn ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
            </button>
          )}
        </div>

        {/* Mobile Toggle */}
        <div className="flex items-center gap-4 md:hidden">
          <button onClick={() => navigate('/search')} className="p-2 text-gray-600">
            <Search size={22} />
          </button>
          <button id="mobile-menu-toggle" className="p-2 text-gray-600" onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute left-0 right-0 top-full border-b border-gray-100 bg-white p-6 shadow-xl md:hidden"
          >
            <div className="flex flex-col gap-6">
              <div className="relative">
                <form onSubmit={handleSearch} className="relative flex items-center">
                  <input
                    type="text"
                    placeholder="ابحث هنا..."
                    value={searchQuery}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-2xl bg-gray-100 px-10 py-3 text-sm outline-none shadow-inner"
                  />
                  <Search className="absolute right-3 text-gray-400" size={18} />
                </form>
                
                <AnimatePresence>
                  {showSuggestions && filteredSuggestions.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 overflow-hidden rounded-2xl border border-gray-50 bg-white shadow-lg"
                    >
                      {filteredSuggestions.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => handleSuggestionClick(s.id)}
                          className="flex w-full items-center justify-between border-b border-gray-50 last:border-0 px-4 py-4 text-right text-sm active:bg-gray-100"
                        >
                          <span className="font-bold line-clamp-1">{s.title}</span>
                          <ArrowUpRight size={16} className="text-gray-400" />
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <Link to="/" onClick={() => setIsOpen(false)} className="flex items-center justify-center rounded-2xl bg-gray-50 py-4 text-gray-600">الرئيسية</Link>
                <Link to="/search" onClick={() => setIsOpen(false)} className="flex items-center justify-center rounded-2xl bg-gray-50 py-4 text-gray-600">استكشف</Link>
                {user && (
                  <>
                    <Link to="/create" onClick={() => setIsOpen(false)} className="flex items-center justify-center rounded-2xl bg-gray-50 py-4 text-gray-600">اكتب</Link>
                    <Link to="/profile" onClick={() => setIsOpen(false)} className="flex items-center justify-center rounded-2xl bg-gray-50 py-4 text-gray-600">حسابي</Link>
                  </>
                )}
              </div>
              
              {user ? (
                <button onClick={handleLogout} className="flex items-center justify-center gap-2 rounded-2xl bg-red-50 py-4 text-sm font-bold text-red-600">
                  <LogOut size={18} />
                  <span>تسجيل الخروج</span>
                </button>
              ) : (
                <button 
                  onClick={handleLogin} 
                  disabled={loggingIn}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-black py-4 text-sm font-extrabold text-white disabled:opacity-50"
                >
                  {loggingIn ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />}
                  <span>{loggingIn ? 'جاري الدخول...' : 'تسجيل الدخول'}</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <motion.div
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="h-12 w-12 rounded-xl bg-black"
        />
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div dir="rtl" className="min-h-screen bg-white font-sans text-gray-900 overflow-x-hidden selection:bg-black selection:text-white">
        <Navbar user={user} />
        <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
          <Routes>
            <Route path="/" element={<HomePage user={user} />} />
            <Route path="/article/:id" element={<ArticleView />} />
            <Route path="/create" element={user ? <EditorPage /> : <HomePage />} />
            <Route path="/edit/:id" element={user ? <EditorPage /> : <HomePage />} />
            <Route path="/profile" element={user ? <ProfilePage user={user} /> : <HomePage />} />
            <Route path="/search" element={<SearchPage />} />
          </Routes>
        </main>
        
        <footer className="mt-20 border-t border-gray-100 py-12">
          <div className="mx-auto max-w-7xl px-4 text-center md:px-8">
            <p className="text-gray-400 text-sm">© 2026 منصة مقالاتي. جميع الحقوق محفوظة.</p>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}
