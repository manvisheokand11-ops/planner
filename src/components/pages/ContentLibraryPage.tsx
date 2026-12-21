import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Film,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  PenSquare,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatBytes } from '../../lib/platforms';
import type { MediaAsset, MediaAssetKind } from '../../types';
import { Badge, ConfirmModal, EmptyState, Modal, PlatformPill } from '../ui/Primitives';

type LibraryTab = 'media' | 'captions' | 'hashtags';

export const ContentLibraryPage: React.FC = () => {
  const {
    mediaAssets,
    mediaFolders,
    clients,
    savedCaptions,
    hashtagCollections,
    createFolder,
    renameMediaFolder,
    deleteMediaFolder,
    uploadMediaFile,
    renameMediaAsset,
    moveMediaAsset,
    deleteMediaAsset,
    saveCaptionToLibrary,
    deleteSavedCaption,
    saveHashtagCollection,
    deleteHashtagCollection,
    canEditContent,
    navigate,
    globalSearch,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<LibraryTab>('media');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | MediaAssetKind>('all');
  const [uploadKind, setUploadKind] = useState<'auto' | MediaAssetKind>('auto');
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ kind: 'asset' | 'folder'; id: string; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'asset' | 'caption' | 'hashtag' | 'folder'; id: string } | null>(null);

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const [captionModalOpen, setCaptionModalOpen] = useState(false);
  const [newCapTitle, setNewCapTitle] = useState('');
  const [newCapContent, setNewCapContent] = useState('');
  const [newCapCategory, setNewCapCategory] = useState('Editorial');

  const [hashModalOpen, setHashModalOpen] = useState(false);
  const [newHashName, setNewHashName] = useState('');
  const [newHashTags, setNewHashTags] = useState('');

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredAssets = useMemo(
    () =>
      mediaAssets.filter((a) => {
        if (selectedFolderId !== 'all' && a.folder_id !== selectedFolderId) return false;
        if (mediaFilter !== 'all' && a.media_type !== mediaFilter) return false;
        if (
          globalSearch.trim() &&
          !a.name.toLowerCase().includes(globalSearch.toLowerCase()) &&
          !a.tags.some((t) => t.toLowerCase().includes(globalSearch.toLowerCase()))
        ) {
          return false;
        }
        return true;
      }),
    [mediaAssets, selectedFolderId, mediaFilter, globalSearch]
  );

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      await uploadMediaFile(
        f,
        selectedFolderId === 'all' ? null : selectedFolderId,
        null,
        uploadKind === 'auto' ? undefined : uploadKind
      );
    }
    e.target.value = '';
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await createFolder(newFolderName.trim());
    setNewFolderName('');
    setFolderModalOpen(false);
  };

  const handleSaveCaption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCapTitle.trim() || !newCapContent.trim()) return;
    await saveCaptionToLibrary({
      title: newCapTitle.trim(),
      content: newCapContent.trim(),
      category: newCapCategory,
    });
    setNewCapTitle('');
    setNewCapContent('');
    setCaptionModalOpen(false);
  };

  const handleSaveHashtags = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHashName.trim() || !newHashTags.trim()) return;
    const tags = newHashTags
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    await saveHashtagCollection({ name: newHashName.trim(), hashtags: tags });
    setNewHashName('');
    setNewHashTags('');
    setHashModalOpen(false);
  };

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
    pushToast('Copied to clipboard', undefined, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#171717] tracking-tight">Content Library</h2>
          <p className="text-xs text-[#525252] mt-1">
            Centralized visual assets, brand folders, reusable captions, and curated hashtag sets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#FAFAFA] p-1 border border-[#E5E5E5]">
            {([
              ['media', 'Media Gallery'],
              ['captions', 'Saved Captions'],
              ['hashtags', 'Hashtag Sets'],
            ] as [LibraryTab, string][]).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === id ? 'bg-[#FFFFFF] text-[#171717] shadow-xs' : 'text-[#525252]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'media' && (
            <>
              <button
                onClick={() => setFolderModalOpen(true)}
                className="sf-btn-secondary px-3 py-2 text-xs flex items-center gap-1.5"
              >
                <FolderPlus className="w-3.5 h-3.5 text-[#525252]" />
                <span>New Folder</span>
              </button>
              <select
                value={uploadKind}
                onChange={(e) => setUploadKind(e.target.value as 'auto' | MediaAssetKind)}
                className="sf-input px-2.5 py-2 text-xs"
                title="Category for uploaded files"
              >
                <option value="auto">Auto Category</option>
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="reel">Reel</option>
                <option value="logo">Logo</option>
                <option value="banner">Banner</option>
                <option value="design">Creative Design</option>
                <option value="document">Document / PDF</option>
              </select>
              <label className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Asset</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx,.svg"
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>
            </>
          )}

          {tab === 'captions' && (
            <button
              onClick={() => setCaptionModalOpen(true)}
              className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save New Caption</span>
            </button>
          )}

          {tab === 'hashtags' && (
            <button
              onClick={() => setHashModalOpen(true)}
              className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Hashtag Set</span>
            </button>
          )}
        </div>
      </div>

      {/* MEDIA GALLERY TAB */}
      {tab === 'media' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setSelectedFolderId('all')}
                className={`px-3 py-1.5 rounded-xl text-xs border transition-colors ${
                  selectedFolderId === 'all'
                    ? 'bg-[#EEEEEE] border-[#171717] text-[#171717] font-medium'
                    : 'bg-[#FFFFFF] border-[#E5E5E5] text-[#525252]'
                }`}
              >
                All Assets ({mediaAssets.length})
              </button>
              {mediaFolders.map((f) => (
                <div key={f.id} className="inline-flex items-center rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] overflow-hidden">
                  <button
                    onClick={() => setSelectedFolderId(f.id)}
                    className={`px-3 py-1.5 text-xs transition-colors ${
                      selectedFolderId === f.id
                        ? 'bg-[#EEEEEE] text-[#171717] font-medium'
                        : 'text-[#525252] hover:bg-[#FAFAFA]'
                    }`}
                  >
                    {f.name}
                  </button>
                  {canEditContent && (
                    <button
                      type="button"
                      onClick={() => setRenameTarget({ kind: 'folder', id: f.id, name: f.name })}
                      className="px-1.5 py-1.5 text-[#737373] hover:text-[#171717] border-l border-[#E5E5E5]"
                      title="Rename folder"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <select
              value={mediaFilter}
              onChange={(e) => setMediaFilter(e.target.value as 'all' | MediaAssetKind)}
              className="sf-input w-auto px-3 py-1.5 text-xs"
            >
              <option value="all">All Asset Types</option>
              <option value="image">Images</option>
              <option value="video">Videos</option>
              <option value="reel">Reels</option>
              <option value="logo">Logos</option>
              <option value="banner">Banners</option>
              <option value="design">Creative Designs</option>
              <option value="document">Documents & PDFs</option>
            </select>
          </div>

          {filteredAssets.length === 0 ? (
            <EmptyState
              icon={<ImageIcon className="w-5 h-5" />}
              title="No media assets found"
              description="Upload editorial photography or video reels to reuse across client schedules."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredAssets.map((asset) => (
                <div key={asset.id} className="sf-card sf-card-hover overflow-hidden flex flex-col">
                  <div
                    onClick={() => setPreviewAsset(asset)}
                    className="relative h-48 bg-[#F5F5F5] cursor-pointer group overflow-hidden"
                  >
                    {asset.media_type === 'video' || asset.media_type === 'reel' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#525252]">
                        <Film className="w-7 h-7 text-[#525252] mb-1" />
                        <span className="text-xs capitalize">{asset.media_type} Asset</span>
                      </div>
                    ) : asset.media_type === 'document' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#525252]">
                        <FileText className="w-7 h-7 text-[#525252] mb-1" />
                        <span className="text-xs">Document</span>
                      </div>
                    ) : asset.media_type === 'design' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#525252]">
                        <Layers className="w-7 h-7 text-[#525252] mb-1" />
                        <span className="text-xs">Creative Design</span>
                      </div>
                    ) : (
                      <img
                        src={asset.file_url}
                        alt={asset.name}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    )}
                    <div className="absolute top-2.5 right-2.5">
                      <Badge variant="neutral">{asset.media_type}</Badge>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-[#171717] truncate">{asset.name}</p>
                      <p className="text-[11px] text-[#525252] mt-0.5 truncate">
                        {clients.find((c) => c.id === asset.client_id)?.name || 'Workspace'} · {formatBytes(asset.file_size)}
                      </p>
                      <p className="text-[10px] text-[#525252] mt-0.5">
                        Uploaded {new Date(asset.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#E5E5E5]">
                      <button
                        onClick={() =>
                          navigate('create-post', { media_urls: [asset.file_url] })
                        }
                        className="text-[11px] font-medium text-[#171717] hover:text-[#333333] flex items-center gap-1"
                      >
                        <PenSquare className="w-3 h-3" />
                        <span>Use in Post</span>
                      </button>
                      <div className="flex items-center gap-1">
                        <a
                          href={asset.file_url}
                          download={asset.name}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA]"
                          title="Download"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          onClick={() => setRenameTarget({ kind: 'asset', id: asset.id, name: asset.name })}
                          className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA]"
                          title="Rename"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setPreviewAsset(asset)}
                          className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA]"
                          title="Preview"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget({ kind: 'asset', id: asset.id })}
                          className="p-1.5 rounded-lg text-[#525252] hover:text-[#991B1B] hover:bg-[#F5ECEC]"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* SAVED CAPTIONS TAB */}
      {tab === 'captions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedCaptions.map((cap) => (
            <div key={cap.id} className="sf-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <Badge variant="beige">{cap.category}</Badge>
                  {cap.platform && <PlatformPill platform={cap.platform} compact />}
                </div>
                <h4 className="text-sm font-semibold text-[#171717]">{cap.title}</h4>
                <p className="text-xs text-[#525252] mt-2 leading-relaxed whitespace-pre-wrap">
                  {cap.content}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#E5E5E5]">
                <button
                  onClick={() => navigate('create-post', { caption: cap.content })}
                  className="text-xs font-medium text-[#171717] hover:text-[#333333]"
                >
                  Use in Post
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => copyText(cap.id, cap.content)}
                    className="p-1.5 rounded-lg text-[#525252] hover:bg-[#FAFAFA]"
                  >
                    {copiedId === cap.id ? <Check className="w-3.5 h-3.5 text-[#5C6F63]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => setDeleteTarget({ kind: 'caption', id: cap.id })}
                    className="p-1.5 rounded-lg text-[#525252] hover:text-[#991B1B] hover:bg-[#F5ECEC]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* HASHTAG SETS TAB */}
      {tab === 'hashtags' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {hashtagCollections.map((col) => (
            <div key={col.id} className="sf-card p-5 flex flex-col justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-[#171717] mb-2">{col.name}</h4>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {col.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] text-xs text-[#525252]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#E5E5E5]">
                <button
                  onClick={() => navigate('create-post', { hashtags: col.hashtags })}
                  className="text-xs font-medium text-[#171717] hover:text-[#333333]"
                >
                  Use in Post
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => copyText(col.id, col.hashtags.join(' '))}
                    className="p-1.5 rounded-lg text-[#525252] hover:bg-[#FAFAFA]"
                  >
                    {copiedId === col.id ? <Check className="w-3.5 h-3.5 text-[#5C6F63]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => deleteHashtagCollection(col.id)}
                    className="p-1.5 rounded-lg text-[#525252] hover:text-[#991B1B] hover:bg-[#F5ECEC]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview File Modal */}
      <Modal
        open={Boolean(previewAsset)}
        onClose={() => setPreviewAsset(null)}
        title={previewAsset?.name || 'Asset Preview'}
        subtitle={previewAsset ? `${previewAsset.mime_type} • ${formatBytes(previewAsset.file_size)}` : ''}
        maxWidth="max-w-2xl"
      >
        {previewAsset && (
          <div className="space-y-4">
            {previewAsset.media_type === 'video' || previewAsset.media_type === 'reel' ? (
              <video src={previewAsset.file_url} controls className="w-full max-h-96 rounded-xl bg-black" />
            ) : previewAsset.media_type === 'document' &&
              (previewAsset.mime_type === 'application/pdf' || previewAsset.name.toLowerCase().endsWith('.pdf')) ? (
              <iframe
                src={previewAsset.file_url}
                title={previewAsset.name}
                className="w-full h-[420px] rounded-xl border border-[#E5E5E5] bg-[#FAFAFA]"
              />
            ) : previewAsset.media_type === 'document' ? (
              <div className="p-10 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] text-center space-y-2">
                <FileText className="w-10 h-10 text-[#525252] mx-auto" />
                <p className="text-sm font-medium text-[#171717]">{previewAsset.name}</p>
                <p className="text-xs text-[#525252]">Document ready for download.</p>
              </div>
            ) : (
              <img
                src={previewAsset.file_url}
                alt={previewAsset.name}
                className="w-full max-h-[420px] object-contain rounded-xl bg-[#F5F5F5] border border-[#E5E5E5]"
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E5E5]">
              <select
                value={previewAsset.folder_id || ''}
                onChange={async (e) => {
                  const nextF = e.target.value || null;
                  await moveMediaAsset(previewAsset.id, nextF);
                  setPreviewAsset({ ...previewAsset, folder_id: nextF });
                }}
                className="sf-input w-auto text-xs"
              >
                <option value="">All Assets (No Folder)</option>
                {mediaFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    Folder: {f.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <a
                  href={previewAsset.file_url}
                  download={previewAsset.name}
                  target="_blank"
                  rel="noreferrer"
                  className="sf-btn-secondary text-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  onClick={() => {
                    const url = previewAsset.file_url;
                    const mt = previewAsset.media_type;
                    setPreviewAsset(null);
                    navigate('create-post', { media_urls: [url], media_type: mt });
                  }}
                  className="sf-btn-primary text-xs"
                >
                  Create Post with Asset
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Rename Asset or Folder Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title={renameTarget?.kind === 'folder' ? 'Rename Folder' : 'Rename File'}
      >
        {renameTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!renameTarget.name.trim()) return;
              if (renameTarget.kind === 'folder') {
                await renameMediaFolder(renameTarget.id, renameTarget.name);
              } else {
                await renameMediaAsset(renameTarget.id, renameTarget.name);
              }
              setRenameTarget(null);
            }}
            className="space-y-4"
          >
            <input
              type="text"
              value={renameTarget.name}
              onChange={(e) => setRenameTarget({ ...renameTarget, name: e.target.value })}
              className="sf-input"
              autoFocus
            />
            <div className="flex justify-between gap-2">
              {renameTarget.kind === 'folder' && (
                <button
                  type="button"
                  onClick={async () => {
                    await deleteMediaFolder(renameTarget.id);
                    if (selectedFolderId === renameTarget.id) setSelectedFolderId('all');
                    setRenameTarget(null);
                  }}
                  className="sf-btn-destructive text-xs"
                >
                  Delete Folder
                </button>
              )}
              <div className="flex gap-2 ml-auto">
                <button type="button" onClick={() => setRenameTarget(null)} className="sf-btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="sf-btn-primary text-xs">
                  Save Name
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* New Folder Modal */}
      <Modal open={folderModalOpen} onClose={() => setFolderModalOpen(false)} title="Create Media Folder">
        <form onSubmit={handleCreateFolder} className="space-y-4">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="e.g., Spring Editorial Campaign"
            className="sf-input w-full px-3.5 py-2 text-xs"
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFolderModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Create Folder
            </button>
          </div>
        </form>
      </Modal>

      {/* Save Caption Modal */}
      <Modal open={captionModalOpen} onClose={() => setCaptionModalOpen(false)} title="Save Reusable Caption">
        <form onSubmit={handleSaveCaption} className="space-y-4">
          <input
            type="text"
            value={newCapTitle}
            onChange={(e) => setNewCapTitle(e.target.value)}
            placeholder="Caption title"
            className="sf-input w-full px-3.5 py-2 text-xs"
          />
          <input
            type="text"
            value={newCapCategory}
            onChange={(e) => setNewCapCategory(e.target.value)}
            placeholder="Category (e.g., Product Launch)"
            className="sf-input w-full px-3.5 py-2 text-xs"
          />
          <textarea
            rows={4}
            value={newCapContent}
            onChange={(e) => setNewCapContent(e.target.value)}
            placeholder="Write reusable caption template..."
            className="sf-input w-full p-3 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCaptionModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Save Caption
            </button>
          </div>
        </form>
      </Modal>

      {/* Save Hashtags Modal */}
      <Modal open={hashModalOpen} onClose={() => setHashModalOpen(false)} title="Save Hashtag Collection">
        <form onSubmit={handleSaveHashtags} className="space-y-4">
          <input
            type="text"
            value={newHashName}
            onChange={(e) => setNewHashName(e.target.value)}
            placeholder="Collection name"
            className="sf-input w-full px-3.5 py-2 text-xs"
          />
          <textarea
            rows={3}
            value={newHashTags}
            onChange={(e) => setNewHashTags(e.target.value)}
            placeholder="#minimalism #editorial #quietluxury"
            className="sf-input w-full p-3 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setHashModalOpen(false)} className="sf-btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Save Collection
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'asset') await deleteMediaAsset(deleteTarget.id);
          if (deleteTarget.kind === 'caption') await deleteSavedCaption(deleteTarget.id);
          if (deleteTarget.kind === 'hashtag') await deleteHashtagCollection(deleteTarget.id);
        }}
        title="Remove library item"
        description="Are you sure you want to delete this item from the Content Library? This action cannot be undone."
        confirmLabel="Delete Item"
      />
    </div>
  );
};
