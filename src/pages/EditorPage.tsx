import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection } from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../lib/firebase';
import { summarizeArticle, suggestTags } from '../services/geminiService';
import { motion } from 'motion/react';
import { Save, Sparkles, Image as ImageIcon, ArrowRight, Loader2, Tag as TagIcon, X } from 'lucide-react';

export default function EditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('عام');
  const [coverImage, setCoverImage] = useState('');
  const [summary, setSummary] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [tagsLoading, setTagsLoading] = useState(false);

  useEffect(() => {
    if (id) {
      async function fetchArticle() {
        try {
          const docRef = doc(db, 'articles', id);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            setTitle(data.title);
            setContent(data.content);
            setCategory(data.category);
            setCoverImage(data.coverImage || '');
            setSummary(data.summary || '');
            setTags(data.tags || []);
          }
        } catch (error) {
          console.error("Fetch article error", error);
        }
      }
      fetchArticle();
    }
  }, [id]);

  const handleSave = async () => {
    if (!auth.currentUser) return;
    if (!title || !content) {
      alert("يرجى ملء العنوان والمحتوى");
      return;
    }

    setLoading(true);
    const articleId = id || doc(collection(db, 'articles')).id;
    const path = `articles/${articleId}`;

    const articleData = {
      title,
      content,
      category,
      tags,
      summary: summary || content.substring(0, 150) + "...",
      coverImage,
      authorId: auth.currentUser.uid,
      authorName: auth.currentUser.displayName || 'كاتب مجهول',
      updatedAt: serverTimestamp(),
      published: true,
    };

    try {
      if (id) {
        await updateDoc(doc(db, path), articleData);
      } else {
        await setDoc(doc(db, path), {
          ...articleData,
          id: articleId,
          createdAt: serverTimestamp(),
        });
      }
      navigate(`/article/${articleId}`);
    } catch (error) {
      handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.WRITE, path);
    } finally {
      setLoading(false);
    }
  };

  const handleAiSummary = async () => {
    if (!content) return;
    setAiLoading(true);
    const aiSummary = await summarizeArticle(content);
    setSummary(aiSummary);
    setAiLoading(false);
  };

  const handleSuggestTags = async () => {
    if (!content) return;
    setTagsLoading(true);
    const suggested = await suggestTags(content);
    // Combine with existing tags and remove duplicates
    setTags(prev => [...new Set([...prev, ...suggested])]);
    setTagsLoading(false);
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{id ? 'تعديل المقال' : 'كتابة مقال جديد'}</h1>
        <div className="flex gap-4">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 rounded-full border border-gray-200 px-6 py-2 text-sm font-medium hover:bg-gray-50"
          >
            إلغاء
          </button>
          <button
            onClick={handleSave}
            disabled={loading}
            className="flex items-center gap-2 rounded-full bg-black px-8 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
          >
            {loading ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
            <span>نشر المقال</span>
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-4">
        {/* Main Content */}
        <div className="lg:col-span-3 space-y-6">
          <input
            type="text"
            placeholder="عنوان المقال..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border-none bg-transparent text-4xl font-bold leading-tight outline-none placeholder:text-gray-200"
          />

          <textarea
            placeholder="ابدأ الكتابة هنا... (يدعم لغة Markdown)"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-[500px] w-full resize-none border-none bg-transparent text-lg leading-relaxed outline-none placeholder:text-gray-200"
          />
        </div>

        {/* Sidebar Settings */}
        <div className="space-y-8 rounded-3xl border border-gray-100 bg-gray-50/50 p-6">
          <div>
            <label className="block text-sm font-bold text-gray-500 mb-3">التصنيف</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-2 outline-none focus:ring-2 focus:ring-black"
            >
              <option value="تكنولوجيا">تكنولوجيا</option>
              <option value="ثقافة">ثقافة</option>
              <option value="صحة">صحة</option>
              <option value="سياسة">سياسة</option>
              <option value="أعمال">أعمال</option>
              <option value="عام">عام</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-500 mb-3">صورة الغلاف (رابط)</label>
            <div className="relative">
              <input
                type="text"
                placeholder="https://..."
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-2 pl-10 outline-none focus:ring-2 focus:ring-black"
              />
              <ImageIcon className="absolute left-3 top-2.5 text-gray-400" size={18} />
            </div>
            {coverImage && (
              <img src={coverImage} alt="Preview" className="mt-4 rounded-xl aspect-video object-cover" />
            )}
          </div>

          <div className="border-t border-gray-100 pt-6">
            <button
              onClick={handleAiSummary}
              disabled={aiLoading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-50 px-4 py-3 text-sm font-bold text-indigo-600 transition-colors hover:bg-indigo-100 disabled:opacity-50"
            >
              {aiLoading ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
              <span>تلخيص ذكي (AI)</span>
            </button>
            
            {summary && (
              <div className="mt-4 rounded-2xl bg-white p-4 text-sm text-gray-600 border border-indigo-100">
                <p className="font-bold text-indigo-600 mb-1">ملخص الذكاء الاصطناعي:</p>
                {summary}
              </div>
            )}
          </div>

          <div className="border-t border-gray-100 pt-6">
            <label className="block text-sm font-bold text-gray-500 mb-3">الكلمات الدلالية</label>
            <div className="flex flex-wrap gap-2 mb-4">
              {tags.map((tag) => (
                <span key={tag} className="flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium">
                  {tag}
                  <button onClick={() => removeTag(tag)} className="text-gray-400 hover:text-black">
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            
            <button
              onClick={handleSuggestTags}
              disabled={tagsLoading || !content}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 px-4 py-3 text-sm font-medium text-gray-500 transition-colors hover:border-black hover:text-black disabled:opacity-50"
            >
              {tagsLoading ? <Loader2 className="animate-spin" size={16} /> : <TagIcon size={16} />}
              <span>اقتراح كلمات دلالية</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
