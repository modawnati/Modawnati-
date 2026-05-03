import { collection, query, orderBy, limit, getDocs, startAfter, QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Clock, User, Heart, Loader2 } from 'lucide-react';
import { formatDate, cn } from '../lib/utils';
import { useEffect, useState, useRef, useCallback } from 'react';
import { Bookmark } from 'lucide-react';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';

import { User as FirebaseUser } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

interface Article {
  id: string;
  title: string;
  summary: string;
  authorName: string;
  coverImage?: string;
  createdAt: any;
  category: string;
  likesCount?: number;
}

const PAGE_SIZE = 6;

export default function HomePage({ user }: { user: FirebaseUser | null }) {
  const [articles, setArticles] = useState<Article[]>([]);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loggingIn, setLoggingIn] = useState(false);
  
  const observer = useRef<IntersectionObserver | null>(null);
  const lastArticleRef = useCallback((node: HTMLDivElement | null) => {
    if (loadingMore) return;
    if (observer.current) observer.current.disconnect();
    
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        fetchMoreArticles();
      }
    });
    
    if (node) observer.current.observe(node);
  }, [loadingMore, hasMore]);

  const fetchInitialArticles = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'articles'), 
        orderBy('createdAt', 'desc'), 
        limit(PAGE_SIZE)
      );
      const querySnapshot = await getDocs(q);
      const docs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Article[];
      
      setArticles(docs);
      setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1] || null);
      if (querySnapshot.docs.length < PAGE_SIZE) setHasMore(false);
    } catch (error) {
      console.error("Fetch initial articles error", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMoreArticles = async () => {
    if (!lastDoc || loadingMore || !hasMore) return;
    
    setLoadingMore(true);
    try {
      const q = query(
        collection(db, 'articles'), 
        orderBy('createdAt', 'desc'), 
        startAfter(lastDoc),
        limit(PAGE_SIZE)
      );
      
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        setHasMore(false);
      } else {
        const newDocs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Article[];
        setArticles(prev => [...prev, ...newDocs]);
        setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1]);
        if (querySnapshot.docs.length < PAGE_SIZE) setHasMore(false);
      }
    } catch (error) {
      console.error("Fetch more articles error", error);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchInitialArticles();
  }, []);

  return (
    <div className="space-y-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-[2rem] bg-black px-8 py-24 text-white md:px-16">
        <div className="relative z-10 max-w-2xl">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-bold leading-tight md:text-7xl"
          >
            عالم من <br /> 
            <span className="text-gray-400 italic font-light font-serif">الأفكار والمعرفة</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-6 text-xl text-gray-400"
          >
            شارك أفكارك مع العالم واكتشف مقالات ملهمة في مختلف المجالات من نخبة الكتاب العربي.
          </motion.p>
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-10 flex flex-wrap gap-4"
          >
            {user ? (
              <Link to="/create" className="rounded-full bg-white px-8 py-3 font-bold text-black transition-transform hover:scale-105">
                ابدأ الكتابة الآن
              </Link>
            ) : (
              <button 
                onClick={async () => {
                  setLoggingIn(true);
                  const provider = new (await import('firebase/auth')).GoogleAuthProvider();
                  try {
                    await (await import('firebase/auth')).signInWithPopup(auth, provider);
                    navigate('/create');
                  } catch (error: any) {
                    console.error("Login failed", error);
                    alert("فشل تسجيل الدخول: " + error.message);
                  } finally {
                    setLoggingIn(false);
                  }
                }}
                disabled={loggingIn}
                className="flex items-center gap-2 rounded-full bg-white px-8 py-3 font-bold text-black transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
              >
                {loggingIn ? <Loader2 className="animate-spin" size={20} /> : null}
                <span>{loggingIn ? 'جاري الدخول...' : 'ابدأ الآن (تسجيل دخول)'}</span>
              </button>
            )}
            <Link to="/search" className="rounded-full border border-white/20 px-8 py-3 font-bold text-white transition-all hover:bg-white/10">
              استكشف المقالات
            </Link>
          </motion.div>
        </div>
        <div className="absolute left-[-10%] top-[-10%] h-[120%] w-[120%] opacity-20 blur-3xl">
          <div className="h-full w-full bg-gradient-to-tr from-blue-600 via-purple-600 to-orange-600 animate-pulse" />
        </div>
      </section>

      {/* Featured Articles */}
      <section>
        <div className="mb-10 flex items-center justify-between">
          <h2 className="text-3xl font-bold tracking-tight">أحدث المقالات</h2>
          <Link to="/search" className="flex items-center gap-2 text-gray-500 hover:text-black">
            <span>شاهد الكل</span>
            <ArrowLeft size={18} />
          </Link>
        </div>

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article, idx) => (
            <div 
              key={article.id} 
              ref={idx === articles.length - 1 ? lastArticleRef : null}
            >
              <ArticleCard article={article} index={idx % PAGE_SIZE} />
            </div>
          ))}
        </div>

        {loadingMore && (
          <div className="mt-12 flex justify-center">
            <Loader2 className="animate-spin text-gray-400" size={32} />
          </div>
        )}

        {!hasMore && articles.length > 0 && (
          <div className="mt-12 text-center text-gray-400 text-sm">
            نهاية المقالات. لا يوجد المزيد لعرضه.
          </div>
        )}
      </section>
      
      {/* Newsletter simple placeholder */}
      <section className="rounded-3xl bg-gray-50 p-12 text-center">
        <h2 className="text-3xl font-bold">ابق على اطلاع</h2>
        <p className="mt-4 text-gray-500">اشترك في نشرتنا البريدية لتصلك أحدث المقالات مباشرة في بريدك.</p>
        <div className="mx-auto mt-8 flex max-w-md items-center gap-2">
          <input 
            type="email" 
            placeholder="بريدك الإلكتروني" 
            className="w-full rounded-2xl border border-gray-200 bg-white px-6 py-3 outline-none focus:ring-2 focus:ring-black"
          />
          <button className="rounded-2xl bg-black px-8 py-3 font-bold text-white transition-opacity hover:opacity-90">
            اشترك
          </button>
        </div>
      </section>
    </div>
  );
}

function ArticleCard({ article, index }: { article: Article; index: number }) {
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function checkSaved() {
      if (auth.currentUser) {
        const docRef = doc(db, `users/${auth.currentUser.uid}/savedArticles/${article.id}`);
        const docSnap = await getDoc(docRef);
        setIsSaved(docSnap.exists());
      }
    }
    checkSaved();
  }, [article.id]);

  const handleSaveToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!auth.currentUser) {
      alert("يرجى تسجيل الدخول لحفظ المقال");
      return;
    }

    setSaving(true);
    const saveRef = doc(db, `users/${auth.currentUser.uid}/savedArticles/${article.id}`);

    try {
      if (isSaved) {
        await deleteDoc(saveRef);
        setIsSaved(false);
      } else {
        await setDoc(saveRef, {
          articleId: article.id,
          title: article.title,
          authorName: article.authorName,
          savedAt: serverTimestamp()
        });
        setIsSaved(true);
      }
    } catch (error) {
      console.error("Save error", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="group flex flex-col space-y-4"
    >
      <Link to={`/article/${article.id}`} className="block overflow-hidden rounded-3xl bg-gray-100 aspect-video relative">
        {article.coverImage ? (
          <img 
            src={article.coverImage} 
            alt={article.title} 
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gray-200 text-gray-400">
            <span className="text-sm font-medium">لا توجد صورة</span>
          </div>
        )}
        <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-black border border-gray-100">
          {article.category}
        </div>
        
        <button 
          onClick={handleSaveToggle}
          disabled={saving}
          className={cn(
            "absolute bottom-4 left-4 p-2 rounded-xl transition-all border",
            isSaved 
              ? "bg-indigo-600 text-white border-indigo-600" 
              : "bg-white/90 text-gray-400 hover:text-black border-white shadow-sm"
          )}
        >
          <Bookmark size={18} fill={isSaved ? "currentColor" : "none"} />
        </button>
      </Link>
      
      <div className="flex items-center gap-4 text-xs font-medium text-gray-400">
        <span className="flex items-center gap-1">
          <User size={14} />
          {article.authorName}
        </span>
        <span className="flex items-center gap-1">
          <Clock size={14} />
          {formatDate(article.createdAt)}
        </span>
        <span className="flex items-center gap-1">
          <Heart size={14} />
          {article.likesCount || 0}
        </span>
      </div>

      <Link to={`/article/${article.id}`} className="block group-hover:underline">
        <h3 className="text-2xl font-bold leading-snug text-gray-900 line-clamp-2">
          {article.title}
        </h3>
      </Link>
      
      <p className="text-gray-600 line-clamp-3 leading-relaxed">
        {article.summary}
      </p>
    </motion.div>
  );
}
