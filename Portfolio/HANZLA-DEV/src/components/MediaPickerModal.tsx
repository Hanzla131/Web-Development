import React, { useState, useRef } from 'react';
import { Upload, Link as LinkIcon, X, Check, Trash2, Search, Image as ImageIcon, Loader2 } from 'lucide-react';
import { MediaItem } from '../types/portfolio';
import { api } from '../api';

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectImage: (imageUrl: string) => void;
  mediaList: MediaItem[];
  onRefreshMedia: () => void;
  categoryHint?: 'projects' | 'profile' | 'education' | 'certificates' | 'general';
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectImage,
  mediaList,
  onRefreshMedia,
  categoryHint = 'general',
}) => {
  const [activeTab, setActiveTab] = useState<'library' | 'upload' | 'url'>('library');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  
  // URL Import State
  const [onlineUrl, setOnlineUrl] = useState('');
  const [urlName, setUrlName] = useState('');
  
  // Drag & drop upload state
  const [isDragging, setIsDragging] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    setUploadLoading(true);
    setUploadError(null);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64Data = reader.result as string;
          const res = await api.uploadMedia({
            filename: file.name,
            base64Data,
            category: categoryHint,
            tags: [categoryHint, 'uploaded']
          });
          onRefreshMedia();
          onSelectImage(res.item.url);
          onClose();
        } catch (err: any) {
          setUploadError(err.message || 'Failed to upload image file');
        } finally {
          setUploadLoading(false);
        }
      };
      reader.onerror = () => {
        setUploadError('Failed to read file from disk');
        setUploadLoading(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setUploadError(err.message);
      setUploadLoading(false);
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onlineUrl) return;
    setUploadLoading(true);
    setUploadError(null);

    try {
      const res = await api.importMediaUrl({
        url: onlineUrl,
        originalName: urlName || 'Imported Asset',
        category: categoryHint,
        tags: [categoryHint, 'external']
      });
      onRefreshMedia();
      onSelectImage(res.item.url);
      onClose();
    } catch (err: any) {
      setUploadError(err.message || 'Failed to import remote URL');
    } finally {
      setUploadLoading(false);
    }
  };

  const handleDeleteMedia = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Permanently delete this asset?')) {
      try {
        await api.deleteMedia(id);
        onRefreshMedia();
      } catch (err: any) {
        if (err.message && err.message.includes('currently in active use')) {
          if (confirm(`${err.message}\n\nDo you want to FORCE delete this media asset anyway? (This may break existing project thumbnails or avatar)`)) {
            try {
              await api.deleteMedia(id, true);
              onRefreshMedia();
            } catch (forceErr: any) {
              alert(forceErr.message);
            }
          }
        } else {
          alert(err.message);
        }
      }
    }
  };

  const filteredMedia = mediaList.filter((m) => {
    const matchesSearch = m.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.originalName && m.originalName.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCat = selectedCategory === 'all' || m.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in font-sans">
      <div className="relative w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl bg-[#090d19] border border-cyan-500/30 shadow-2xl overflow-hidden">
        {/* Modal Top Header */}
        <div className="px-6 py-4 bg-[#0c1222] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-cyan-400" />
            <h3 className="font-display text-base font-bold text-white tracking-wide">
              Media Asset Manager & Image Picker
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white border border-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-2 px-6 py-3 bg-[#070b14] border-b border-white/10 text-xs">
          <button
            onClick={() => setActiveTab('library')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'library'
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/40'
                : 'text-slate-400 hover:text-white font-medium'
            }`}
          >
            Media Library ({mediaList.length})
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'upload'
                ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload From Laptop</span>
          </button>
          <button
            onClick={() => setActiveTab('url')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'url'
                ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span>Paste Online URL</span>
          </button>
        </div>

        {/* Error message */}
        {uploadError && (
          <div className="mx-6 mt-3 p-3 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-300 text-xs">
            {uploadError}
          </div>
        )}

        {/* Body Container */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB: MEDIA LIBRARY */}
          {activeTab === 'library' && (
            <div className="space-y-4">
              {/* Search & Filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search media by filename..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#030712] border border-white/10 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#030712] border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="all">All Categories</option>
                  <option value="projects">Projects</option>
                  <option value="profile">Profile</option>
                  <option value="education">Education</option>
                  <option value="certificates">Certificates</option>
                  <option value="general">General</option>
                </select>
              </div>

              {/* Grid of Images */}
              {filteredMedia.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs space-y-2">
                  <ImageIcon className="w-8 h-8 mx-auto text-slate-600" />
                  <p>No images found matching criteria.</p>
                  <button
                    onClick={() => setActiveTab('upload')}
                    className="text-cyan-400 hover:underline inline-block mt-1"
                  >
                    Upload an image now
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {filteredMedia.map((media) => (
                    <div
                      key={media.id}
                      onClick={() => {
                        onSelectImage(media.url);
                        onClose();
                      }}
                      className="group relative aspect-square rounded-xl bg-slate-950 border border-white/10 overflow-hidden hover:border-cyan-400 cursor-pointer transition-all shadow-md"
                    >
                      <img
                        src={media.url}
                        alt={media.originalName || media.filename}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80';
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2 flex flex-col justify-between">
                        <div className="flex justify-end">
                          <button
                            onClick={(e) => handleDeleteMedia(media.id, e)}
                            className="p-1 rounded bg-rose-900/80 hover:bg-rose-700 text-rose-200"
                            title="Delete Asset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div>
                          <div className="text-[10px] text-white truncate font-bold">
                            {media.originalName || media.filename}
                          </div>
                          {media.size > 0 && (
                            <div className="text-[9px] text-slate-400">
                              {Math.round(media.size / 1024)} KB
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: UPLOAD FROM LAPTOP */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-cyan-400 bg-cyan-950/20'
                    : 'border-white/10 hover:border-cyan-500/40 bg-[#070b14]/60'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="hidden"
                />

                {uploadLoading ? (
                  <div className="space-y-3">
                    <Loader2 className="w-8 h-8 mx-auto text-cyan-400 animate-spin" />
                    <p className="text-xs text-cyan-300">Encoding and saving image to server disk...</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-cyan-400">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">
                        Drag and drop image here, or browse files from your computer
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Supports PNG, JPG, JPEG, WEBP, GIF, SVG (up to 16MB)
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: PASTE URL */}
          {activeTab === 'url' && (
            <form onSubmit={handleImportUrl} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-slate-400">Direct Image URL (HTTP/HTTPS) *</label>
                <input
                  type="url"
                  required
                  placeholder="https://images.unsplash.com/photo-..."
                  value={onlineUrl}
                  onChange={(e) => setOnlineUrl(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#030712] border border-white/10 text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Asset Label / Title</label>
                <input
                  type="text"
                  placeholder="e.g. Project Architecture Diagram"
                  value={urlName}
                  onChange={(e) => setUrlName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#030712] border border-white/10 text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {onlineUrl && (
                <div className="p-3 rounded-xl bg-[#030712] border border-white/10 space-y-2">
                  <div className="text-[10px] text-slate-400">Live URL Preview:</div>
                  <div className="aspect-video max-w-xs rounded-lg overflow-hidden bg-slate-950 border border-white/10">
                    <img
                      src={onlineUrl}
                      alt="Preview"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80';
                      }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={uploadLoading}
                className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {uploadLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>Register and Select Asset</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
