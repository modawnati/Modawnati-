import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy, doc, getDoc, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { User } from 'firebase/auth';
import { Link } from 'react-router-dom';
import { formatDate, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, PenSquare, Eye, Save, X, Loader2 } from 'lucide-react';

export default function ProfilePage({ user }: { user: User }) {
  const [articles, setArticles] = useState<any[]>([]);
  const [savedArticles, setSavedArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'my' | 'saved'>('my');
  const [bio, setBio] = useState('');
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [savingBio, setSavingBio] = useState(false);

  useEffect(() => {
    async function fetchUserProfile() {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setBio(userDoc.data().bio || '');
        }
      } catch (error) {
        console.error("Fetch profile error", error);
      }
    }
    
    async function fetchData() {
      setLoading(true);
      try {
        // My articles
        const qMy = query(
          collection(db, 'articles'),
          where('authorId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const mySnapshot = await getDocs(qMy);
        setArticles(mySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));

        // Saved articles
        const qSaved = query(
          collection(db, `users/${user.uid}/savedArticles`),
          orderBy('savedAt', 'desc')
        );
        const savedSnapshot = await getDocs(qSaved);
        setSavedArticles(savedSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (error) {
        console.error("Fetch profile data error", error);
      } finally {
        setLoading(false);
      }
    }
    fetchUserProfile();
    fetchData();
  }, [user.uid]);

  const handleSaveBio = async () => {
    setSavingBio(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userRef);
      
      if (userDoc.exists()) {
        await updateDoc(userRef, {
          bio: bio,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          displayName: user.displayName || 'مستخدم',
          email: user.email,
          bio: bio,
          photoURL: user.photoURL,
          createdAt: serverTimestamp()
        });
      }
      setIsEditingBio(false);
    } catch (error) {
      console.error("Save bio error", error);
      alert("فشل حفظ النبذة الشخصية");
    } finally {
      setSavingBio(false);
    }
  };

  return (
    <div className="space-y-12">
      <header className="flex flex-col items-center gap-6 rounded-[2.5rem] bg-gray-50 py-16 text-center shadow-sm">
        {user.photoURL ? (
          <img src={user.photoURL} alt={user.displayName || ''} className="h-32 w-32 rounded-full border-4 border-white shadow-xl" />
        ) : (
          <div className="flex h-32 w-32 items-center justify-center rounded-full bg-black text-white text-4xl font-bold border-4 border-white shadow-xl">
            {user.displayName?.[0] || 'U'}
          </div>
        )}
        <div className="space-y-2">
          <h1 className="text-4xl font-bold">{user.displayName}</h1>
          <p className="text-gray-500">{user.email}</p>
        </div>

        <div className="w-full max-w-lg px-8">
          <AnimatePresence mode="wait">
            {isEditingBio ? (
              <motion.div
                key="edit-bio"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-4"
              >
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="أخبر القراء عنك..."
                  className="w-full rounded-2xl border border-gray-200 bg-white p-4 text-center outline-none focus:ring-2 focus:ring-black"
                  rows={3}
                />
                <div className="flex justify-center gap-2">
                  <button
                    onClick={handleSaveBio}
                    disabled={savingBio}
                    className="flex items-center gap-2 rounded-full bg-black px-6 py-2 text-sm font-bold text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    {savingBio ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                    <span>حفظ التعديلات</span>
                  </button>
                  <button
                    onClick={() => setIsEditingBio(false)}
                    className="flex items-center gap-2 rounded-full bg-gray-100 px-6 py-2 text-sm font-bold text-gray-600 hover:bg-gray-200"
                  >
                    <X size={16} />
                    <span>إلغاء</span>
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="view-bio"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => setIsEditingBio(true)}
                className="cursor-pointer group"
              >
                {bio ? (
                  <p className="text-lg text-gray-700 italic">"{bio}"</p>
                ) : (
                  <p className="text-sm text-gray-400">أضف نبذة شخصية عنك...</p>
                )}
                <div className="mt-4 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="flex items-center gap-1 text-xs text-indigo-600 font-bold">
                    <PenSquare size={12} />
                    تعديل النبذة
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <section>
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-4 border-b border-gray-100 pb-px">
            <button 
              onClick={() => setActiveTab('my')}
              className={cn(
                "pb-4 text-lg font-bold transition-all border-b-2",
                activeTab === 'my' ? "border-black text-black" : "border-transparent text-gray-400 hover:text-black"
              )}
            >
              مقالاتي ({articles.length})
            </button>
            <button 
              onClick={() => setActiveTab('saved')}
              className={cn(
                "pb-4 text-lg font-bold transition-all border-b-2",
                activeTab === 'saved' ? "border-black text-black" : "border-transparent text-gray-400 hover:text-black"
              )}
            >
              قائمة القراءة ({savedArticles.length})
            </button>
          </div>
          <Link to="/create" className="flex items-center justify-center gap-2 rounded-xl bg-black px-6 py-2 text-sm font-bold text-white hover:bg-gray-800 transition-colors">
            <PenSquare size={18} />
            <span>مقال جديد</span>
          </Link>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-black" />
            </div>
          ) : activeTab === 'my' ? (
            articles.length > 0 ? (
              <div className="grid gap-6">
                {articles.map((article) => (
                  <motion.div
                    key={article.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center justify-between rounded-3xl border border-gray-100 p-6 transition-all hover:border-gray-300 hover:shadow-lg"
                  >
                    <div className="space-y-1">
                      <h3 className="text-xl font-bold">{article.title}</h3>
                      <p className="text-sm text-gray-500">تم النشر في {formatDate(article.createdAt?.seconds ? article.createdAt.toDate() : article.createdAt)}</p>
                    </div>
                    <div className="flex gap-4">
                      <Link to={`/article/${article.id}`} className="flex items-center gap-2 text-gray-400 hover:text-black">
                        <Eye size={20} />
                        <span className="hidden sm:inline">عرض</span>
                      </Link>
                      <Link to={`/edit/${article.id}`} className="flex items-center gap-2 text-gray-400 hover:text-indigo-600">
                        <PenSquare size={20} />
                        <span className="hidden sm:inline">تعديل</span>
                      </Link>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border-2 border-dashed border-gray-100 py-20 text-center">
                <p className="text-gray-400">لم تنشر أي مقالات بعد.</p>
              </div>
            )
          ) : (
            savedArticles.length > 0 ? (
              <div className="grid gap-6">
                {savedArticles.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center justify-between rounded-3xl border border-gray-100 p-6 transition-all hover:border-gray-300 hover:shadow-lg"
                  >
                    <div className="space-y-1">
                      <h3 className="text-xl font-bold">{item.title}</h3>
                      <p className="text-sm text-gray-500 font-medium">بواسطة {item.authorName}</p>
                    </div>
                    <Link to={`/article/${item.articleId}`} className="flex items-center gap-2 rounded-full border border-gray-100 px-6 py-2 text-sm font-bold hover:bg-gray-50">
                      اقرأ الآن
                    </Link>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border-2 border-dashed border-gray-100 py-20 text-center">
                <p className="text-gray-400">قائمة القراءة فارغة. ابحث عن مقالات تهمك!</p>
              </div>
            )
          )}
        </div>
      </section>
    </div>
  );
}
