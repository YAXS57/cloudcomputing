"use client";
import { useState, useRef, useEffect } from "react";
import { Upload, FileText, AlertTriangle, Loader2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import api from "@/lib/api";
import type { AssignmentItem } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface SubmitAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignment: AssignmentItem | null;
  onSuccess: () => void;
}

export default function SubmitAssignmentModal({
  isOpen,
  onClose,
  assignment,
  onSuccess,
}: SubmitAssignmentModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      setNote(assignment?.mySubmission?.note || "");
      setUploadError("");
      setUploadProgress(0);
    }
  }, [isOpen, assignment]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/zip",
      "application/x-zip-compressed",
      "application/x-rar-compressed",
      "image/jpeg",
      "image/png",
      "text/plain",
    ];
    if (!allowedTypes.includes(file.type)) {
      setUploadError("Format file tidak didukung. Gunakan PDF, DOCX, ZIP, JPG, PNG, atau TXT.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Ukuran file terlalu besar. Maksimal 10MB.");
      return;
    }
    setSelectedFile(file);
    setUploadError("");
  };

  const handleSubmit = async () => {
    if (!selectedFile || !assignment) return;
    setIsUploading(true);
    setUploadError("");
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (note.trim()) formData.append("note", note.trim());

      await api.post(`/submissions/${assignment.id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => {
          const pct = Math.round((e.loaded * 100) / (e.total || 1));
          setUploadProgress(pct);
        },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setUploadError(err.response?.data?.message || "Gagal mengunggah file tugas. Silakan coba lagi.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isUploading && onClose()}
      title="Pengumpulan Tugas"
      size="md"
    >
      {assignment && (
        <div className="space-y-4">
          <div className="bg-campus-50 border border-campus-200 rounded-lg p-3.5">
            {assignment.course && (
              <p className="text-[11px] font-semibold text-campus-700 uppercase tracking-wide mb-0.5">
                {assignment.course.code} · {assignment.course.title}
              </p>
            )}
            <p className="font-semibold text-slate-900 text-sm">{assignment.title}</p>
            <p className="text-xs text-slate-600 mt-1">
              Tenggat waktu: <span className="font-medium">{formatDate(assignment.deadline)}</span>
            </p>
          </div>

          {assignment.isSubmitted && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800">
                Anda sudah mengumpulkan tugas ini sebelumnya. Mengunggah file baru akan mengganti file
                dan mereset penilaian sementara.
              </p>
            </div>
          )}

          <div>
            <label className="label-field">Berkas Tugas *</label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                selectedFile
                  ? "border-campus-500 bg-campus-50/50"
                  : "border-slate-300 hover:border-campus-500 hover:bg-slate-50"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.zip,.rar,.jpg,.jpeg,.png,.txt"
                onChange={handleFileChange}
              />
              {selectedFile ? (
                <div>
                  <FileText className="h-8 w-8 text-campus-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-900 break-all">{selectedFile.name}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB · Klik untuk mengganti
                  </p>
                </div>
              ) : (
                <div>
                  <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700">Klik untuk memilih berkas</p>
                  <p className="text-xs text-slate-500 mt-1">PDF, DOCX, ZIP, JPG, PNG, TXT (maks. 10MB)</p>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="label-field">Catatan untuk Dosen (opsional)</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input-field resize-none"
              placeholder="Contoh: Berikut laporan tugas yang sudah direvisi sesuai arahan..."
            />
          </div>

          {uploadError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">
              {uploadError}
            </div>
          )}

          {isUploading && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Mengunggah ke penyimpanan cloud...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div
                  className="bg-campus-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button onClick={onClose} disabled={isUploading} className="btn-secondary flex-1">
              Batal
            </button>
            <button
              onClick={handleSubmit}
              disabled={!selectedFile || isUploading}
              className="btn-primary flex-1"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengunggah...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Kumpulkan Tugas
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

