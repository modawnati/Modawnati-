import { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Tag, Filter, Heart, Bookmark } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDate, cn } from '../lib/utils';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth } from '../lib/firebase';

function SearchArticleCard({ article, index }: { article: any; index: number }) {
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
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05 }}
      className="group relative flex flex-col space-y-4 rounded-3xl border border-gray-50 bg-white p-4 shadow-sm transition-all hover:shadow-xl"
    >
      <Link to={`/article/${article.id}`} className="block overflow-hidden rounded-2xl bg-gray-100 aspect-video relative">
        {article.coverImage && (
          <img src={article.coverImage} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" alt="" />
        )}
        <button 
          onClick={handleSaveToggle}
          disabled={saving}
          className={cn(
            "absolute bottom-2 left-2 p-1.5 rounded-lg transition-all border",
            isSaved 
              ? "bg-indigo-600 text-white border-indigo-600 shadow-md" 
              : "bg-white/90 text-gray-400 hover:text-black border-white shadow-sm"
          )}
        >
          <Bookmark size={14} fill={isSaved ? "currentColor" : "none"} />
        </button>
      </Link>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-block rounded-full bg-gray-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-500">
            {article.category}
          </span>
          <div className="flex items-center gap-1 text-[10px] text-gray-400">
            <Heart size={12} />
            <span>{article.likesCount || 0}</span>
          </div>
        </div>
        <Link to={`/article/${article.id}`} className="block">
          <h3 className="text-xl font-bold line-clamp-1 group-hover:underline">{article.title}</h3>
        </Link>
        <p className="text-sm text-gray-500 line-clamp-2">{article.summary}</p>
      </div>
    </motion.div>
  );
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryFromUrl = searchParams.get('q') || '';
  
  const [articles, setArticles] = useState<any[]>([]);
  const [filteredArticles, setFilteredArticles] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState(queryFromUrl);
  const [selectedCategory, setSelectedCategory] = useState('الكل');
  const [loading, setLoading] = useState(true);

  const categories = ['الكل', 'تكنولوجيا', 'ثقافة', 'صحة', 'سياسة', 'أعمال', 'عام'];

  useEffect(() => {
    setSearchTerm(queryFromUrl);
  }, [queryFromUrl]);

  useEffect(() => {
    async function fetchAllArticles() {
      try {
        const q = query(collection(db, 'articles'), orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        const docs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setArticles(docs);
        setFilteredArticles(docs);
      } catch (error) {
        console.error("Search error", error);
      } finally {
        setLoading(false);
      }
    }
    fetchAllArticles();
  }, []);

  useEffect(() => {
    const filtered = articles.filter(article => {
      const matchesSearch = article.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            article.summary.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'الكل' || article.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
    setFilteredArticles(filtered);
  }, [searchTerm, selectedCategory, articles]);

  return (
    <div className="space-y-12">
      <header className="rounded-[2.5rem] bg-indigo-50 px-8 py-16 text-center md:px-16">
        <h1 className="text-4xl font-bold tracking-tight text-indigo-900">استكشف المقالات</h1>
        <p className="mt-4 text-indigo-600/80">ابحث عن ما يهمك في أرشيفنا الغني بالمعرفة.</p>
        
        <div className="mx-auto mt-10 max-w-2xl relative">
          <input
            type="text"
            placeholder="ابحث بالعنوان أو الموضوع..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-2xl border-none bg-white px-14 py-4 text-lg shadow-xl outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <Search className="absolute right-5 top-4.5 text-indigo-300" size={24} />
        </div>
      </header>

      <div className="flex flex-col gap-8 md:flex-row">
        {/* Sidebar Filters */}
        <aside className="w-full space-y-6 md:w-64">
          <div className="flex items-center gap-2 font-bold text-gray-900">
            <Filter size={18} />
            <span>تصفية حسب التصنيف</span>
          </div>
          <div className="flex flex-wrap gap-2 md:flex-col">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl px-4 py-2 text-right text-sm font-medium transition-colors ${
                  selectedCategory === cat 
                    ? 'bg-black text-white shadow-lg' 
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </aside>

        {/* Results Grid */}
        <div className="flex-1">
          {loading ? (
            <div className="flex justify-center py-20">
               <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-black" />
            </div>
          ) : filteredArticles.length > 0 ? (
            <div className="grid gap-8 sm:grid-cols-2">
              {filteredArticles.map((article, idx) => (
                <SearchArticleCard key={article.id} article={article} index={idx} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="h-20 w-20 rounded-full bg-gray-50 flex items-center justify-center text-gray-200 mb-4">
                <Search size={40} />
              </div>
              <p className="text-gray-400">لم يتم العثور على نتائج للبحث الحالي.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
