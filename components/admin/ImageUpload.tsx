import React, { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { API_URL, clearToken, getToken, resolveImageUrl } from "@/lib/api";
import ImageCropperModal from "./ImageCropperModal";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB

interface ImageUploadProps {
  value: string;
  onChange: (url: string) => void;
  aspectRatio: number;
  label?: string;
}

export default function ImageUpload({ value, onChange, aspectRatio, label = "Upload Gambar" }: ImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      // Reset input value to allow selecting same file again
      e.target.value = "";

      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setUploadError("Format file tidak didukung. Gunakan JPEG, PNG, atau WebP.");
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setUploadError("Ukuran file melebihi batas maksimal 10MB.");
        return;
      }

      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setImageSrc(reader.result?.toString() || "");
        setIsCropping(true);
      });
      reader.readAsDataURL(file);
    }
  };

  const handleCropComplete = async (croppedImageBlob: Blob) => {
    setIsCropping(false);
    setImageSrc(null);
    setUploadError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("image", croppedImageBlob, "upload.jpg");

      const token =
        getToken() ||
        document.cookie
          .split("; ")
          .find((row) => row.startsWith("token="))
          ?.split("=")[1] ||
        null;

      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(`${API_URL}/api/admin/upload`, {
        method: "POST",
        headers,
        body: formData,
      });

      if (res.status === 401 && typeof window !== "undefined") {
        clearToken();
        window.location.href = "/login";
        return;
      }

      if (!res.ok) {
        let errMsg = "Gagal mengupload gambar";
        try {
          const errPayload = await res.json();
          if (errPayload?.error) errMsg = String(errPayload.error);
        } catch {
          // ignore non-json error response
        }
        throw new Error(errMsg);
      }

      const resData = await res.json();
      if (resData?.data?.url) {
        // Store portable relative path (e.g. /uploads/xxx.jpg)
        onChange(String(resData.data.url));
      }
    } catch (e) {
      console.error(e);
      setUploadError(e instanceof Error ? e.message : "Terjadi kesalahan saat mengupload gambar");
    } finally {
      setIsUploading(false);
    }
  };

  const previewUrl = resolveImageUrl(value);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {label && <label className="text-sm font-semibold text-black self-start">{label}</label>}
      <div
        className="flex h-48 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
        style={{ width: `min(100%, 12rem * ${aspectRatio})`, aspectRatio: aspectRatio }}
      >
        {previewUrl ? (
          <img src={previewUrl} alt="Preview" className="h-full w-full object-cover" />
        ) : (
          <Icon name="image" className="h-10 w-10 text-gray-400" />
        )}
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="flex w-max items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-gray-50 disabled:opacity-50"
        >
          {isUploading ? "Mengupload..." : value ? "Ubah Gambar" : "Pilih Gambar"}
        </button>
        <span className="text-[11px] text-gray-500 text-center">
          Format JPEG/PNG/WebP max 10MB.
        </span>
        {uploadError && (
          <span className="text-xs font-medium text-red-500 text-center">{uploadError}</span>
        )}
      </div>

      <input
        type="file"
        accept="image/jpeg, image/png, image/webp"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
      />

      {isCropping && imageSrc && (
        <ImageCropperModal
          isOpen={isCropping}
          onClose={() => {
            setIsCropping(false);
            setImageSrc(null);
          }}
          imageSrc={imageSrc}
          aspectRatio={aspectRatio}
          onCropComplete={handleCropComplete}
        />
      )}
    </div>
  );
}
