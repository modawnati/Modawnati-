import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, orderBy, getDocs, addDoc, serverTimestamp, deleteDoc, setDoc, increment, writeBatch } from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import ReactMarkdown from 'react-markdown';
import { motion } from 'motion/react';
import { User, Clock, Trash2, Edit, ChevronRight, Share2, Heart, Bookmark, Twitter, Facebook } from 'lucide-react';
import { formatDate, cn } from '../lib/utils';

interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: any;
}

export default function ArticleView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [article, setArticle] = useState<any>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  // Sharing handlers
  const shareOnTwitter = () => {
    const url = window.location.href;
    const text = article?.title || '';
    window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, '_blank');
  };

  const shareOnFacebook = () => {
    const url = window.location.href;
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank');
  };

  const shareGeneral = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: article?.title,
          text: article?.summary,
          url: window.location.href,
        });
      } catch (err) {
        console.error('Share failed:', err);
      }
    } else {
      // Fallback: Copy to clipboard
      navigator.clipboard.writeText(window.location.href);
      alert('تم نسخ الرابط!');
    }
  };

  useEffect(() => {
    if (!id) return;

    async function fetchData() {
      try {
        const docRef = doc(db, 'articles', id);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          const data = docSnap.data();
          setArticle({ id: docSnap.id, ...data });
          setLikesCount(data.likesCount || 0);
          
          if (auth.currentUser) {
            const likeDoc = await getDoc(doc(db, `articles/${id}/likes/${auth.currentUser.uid}`));
            setIsLiked(likeDoc.exists());
            
            const saveDoc = await getDoc(doc(db, `users/${auth.currentUser.uid}/savedArticles/${id}`));
            setIsSaved(saveDoc.exists());
          }
        } else {
          // Mock for dev
          setArticle({
            id: 'mock',
            title: 'مستقبل الذكاء الاصطناعي في الوطن العربي',
            content: '# المقدمة\n\nيعتبر الذكاء الاصطناعي اليوم المحرك الأساسي للثورة الصناعية الرابعة...\n\n## التحديات الراھنة\n\nتعاني العديد من الدول العربية من نقص في البيانات الضخمة المفتوحة...',
            authorName: 'أحمد محمد',
            authorId: '123',
            category: 'تكنولوجيا',
            createdAt: new Date().toISOString(),
            coverImage: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&q=80&w=1200'
          });
        }

        const commentsQuery = query(collection(db, `articles/${id}/comments`), orderBy('createdAt', 'desc'));
        const commentsSnap = await getDocs(commentsQuery);
        setComments(commentsSnap.docs.map(d => ({ id: d.id, ...d.data() })) as Comment[]);
      } catch (error) {
        console.error("Fetch data error", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [id]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !newComment.trim() || !id) return;

    const path = `articles/${id}/comments`;
    const commentData = {
      authorId: auth.currentUser.uid,
      authorName: auth.currentUser.displayName || 'مستخدم',
      text: newComment,
      createdAt: serverTimestamp(),
    };

    try {
      const docRef = await addDoc(collection(db, path), commentData);
      setComments([{ id: docRef.id, ...commentData, createdAt: new Date() }, ...comments]);
      setNewComment('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!id || !window.confirm("هل أنت متأكد من حذف هذا التعليق؟")) return;
    const path = `articles/${id}/comments/${commentId}`;
    try {
      await deleteDoc(doc(db, path));
      setComments(prev => prev.filter(c => c.id !== commentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleDelete = async () => {
    if (!id || !window.confirm("هل أنت متأكد من حذف هذا المقال؟")) return;
    const path = `articles/${id}`;
    try {
      await deleteDoc(doc(db, path));
      navigate('/');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleLike = async () => {
    if (!auth.currentUser || !id) {
      alert("يرجى تسجيل الدخول للإعجاب بالمقال");
      return;
    }

    const path = `articles/${id}`;
    const batch = writeBatch(db);
    const likeRef = doc(db, `${path}/likes/${auth.currentUser.uid}`);
    const articleRef = doc(db, path);

    try {
      if (isLiked) {
        batch.delete(likeRef);
        batch.update(articleRef, { 
          likesCount: increment(-1),
          updatedAt: serverTimestamp() 
        });
        setIsLiked(false);
        setLikesCount(prev => Math.max(0, prev - 1));
      } else {
        batch.set(likeRef, {
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp()
        });
        batch.update(articleRef, { 
          likesCount: increment(1),
          updatedAt: serverTimestamp()
        });
        setIsLiked(true);
        setLikesCount(prev => prev + 1);
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      // Revert local state on error
      setIsLiked(!isLiked);
      setLikesCount(prev => isLiked ? prev + 1 : Math.max(0, prev - 1));
    }
  };

  const handleSaveToggle = async () => {
    if (!auth.currentUser || !id || !article) {
      alert("يرجى تسجيل الدخول لحفظ المقال");
      return;
    }

    setSavingStatus(true);
    const path = `users/${auth.currentUser.uid}/savedArticles/${id}`;
    const saveRef = doc(db, path);

    try {
      if (isSaved) {
        await deleteDoc(saveRef);
        setIsSaved(false);
      } else {
        await setDoc(saveRef, {
          articleId: id,
          title: article.title,
          authorName: article.authorName,
          savedAt: serverTimestamp()
        });
        setIsSaved(true);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setSavingStatus(false);
    }
  };

  if (loading) return null;
  if (!article) return <div className="text-center py-20">المقال غير موجود.</div>;

  const isAuthor = auth.currentUser?.uid === article.authorId;

  return (
    <div className="mx-auto max-w-3xl pb-20">
      {/* Header */}
      <header className="mb-12 space-y-6">
        <div className="flex items-center gap-2 text-sm font-bold text-indigo-600">
          <Link to="/" className="hover:underline">الرئيسية</Link>
          <ChevronRight size={14} className="rotate-180" />
          <span>{article.category}</span>
        </div>

        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl font-extrabold leading-tight md:text-5xl"
        >
          {article.title}
        </motion.h1>

        {article.tags && article.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {article.tags.map((tag: string) => (
              <span key={tag} className="rounded-full bg-gray-50 px-3 py-1 text-xs font-medium text-gray-500 border border-gray-100">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-y border-gray-100 py-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
              <User size={24} />
            </div>
            <div>
              <p className="font-bold">{article.authorName}</p>
              <p className="text-sm text-gray-500">{formatDate(article.createdAt)}</p>
            </div>
          </div>
          
          <div className="flex gap-2">
            <button 
              onClick={handleLike}
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-all",
                isLiked ? "bg-red-50 text-red-600" : "bg-gray-50 text-gray-400 hover:text-black"
              )}
            >
              <Heart size={20} fill={isLiked ? "currentColor" : "none"} />
              <span>{likesCount}</span>
            </button>
            <button 
              onClick={handleSaveToggle}
              disabled={savingStatus}
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-all",
                isSaved ? "bg-indigo-50 text-indigo-600" : "bg-gray-50 text-gray-400 hover:text-black"
              )}
            >
              <Bookmark size={20} fill={isSaved ? "currentColor" : "none"} />
              <span>{isSaved ? 'محفوظ' : 'حفظ'}</span>
            </button>
            {isAuthor && (
              <>
                <Link to={`/edit/${id}`} className="p-2 text-gray-400 hover:text-black transition-colors">
                  <Edit size={20} />
                </Link>
                <button onClick={handleDelete} className="p-2 text-gray-400 hover:text-red-600 transition-colors">
                  <Trash2 size={20} />
                </button>
              </>
            )}
            <div className="flex items-center gap-1 border-r border-gray-100 pr-2">
              <button 
                onClick={shareOnTwitter}
                className="p-2 text-gray-400 hover:text-[#1DA1F2] transition-colors"
                title="مشاركة على تويتر"
              >
                <Twitter size={20} fill="currentColor" />
              </button>
              <button 
                onClick={shareOnFacebook}
                className="p-2 text-gray-400 hover:text-[#4267B2] transition-colors"
                title="مشاركة على فيسبوك"
              >
                <Facebook size={20} fill="currentColor" />
              </button>
              <button 
                onClick={shareGeneral}
                className="p-2 text-gray-400 hover:text-black transition-colors"
                title="مشاركة"
              >
                <Share2 size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Cover Image */}
      {article.coverImage && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-12 overflow-hidden rounded-[2.5rem]"
        >
          <img src={article.coverImage} alt={article.title} className="w-full object-cover max-h-[500px]" />
        </motion.div>
      )}

      {/* Content */}
      <article className="markdown-body">
        <ReactMarkdown>{article.content}</ReactMarkdown>
      </article>

      {/* Comments */}
      <section className="mt-20 border-t border-gray-100 pt-12">
        <h3 className="mb-8 text-2xl font-bold">التعليقات ({comments.length})</h3>

        {auth.currentUser ? (
          <form onSubmit={handleAddComment} className="mb-12 space-y-4">
            <textarea
              placeholder="اكتب تعليقك هنا..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 p-4 outline-none focus:ring-2 focus:ring-black"
              rows={3}
            />
            <button className="rounded-full bg-black px-8 py-2 text-sm font-bold text-white hover:bg-gray-800 transition-opacity">
              إرسال التعليق
            </button>
          </form>
        ) : (
          <div className="mb-12 rounded-2xl bg-gray-50 p-6 text-center">
            <p className="text-gray-600">يرجى تسجيل الدخول للتعليق على هذا المقال.</p>
          </div>
        )}

        <div className="space-y-8">
          {comments.map((comment) => {
            const isCommentAuthor = auth.currentUser?.uid === comment.authorId;
            const canDelete = isCommentAuthor || isAuthor;

            return (
              <div key={comment.id} className="group flex gap-4">
                <div className="h-10 w-10 shrink-0 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                  <User size={20} />
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm">{comment.authorName}</p>
                      <span className="text-xs text-gray-400">
                        {comment.createdAt && formatDate(comment.createdAt.seconds ? comment.createdAt.toDate() : comment.createdAt)}
                      </span>
                    </div>
                    {canDelete && (
                      <button 
                        onClick={() => handleDeleteComment(comment.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-all"
                        title="حذف التعليق"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                  <p className="text-gray-700">{comment.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
