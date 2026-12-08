import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";

interface ImageGalleryProps {
  images: Array<{ id: number; image?: string; order: number }>;
  title?: string;
}

export const ImageGallery = ({ images, title }: ImageGalleryProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadedImages, setLoadedImages] = useState<Set<string>>(new Set());

  const validImages = useMemo(
    () =>
      images
        .filter((img) => img.image)
        .sort((a, b) => a.order - b.order),
    [images]
  );

  const currentImage = validImages[currentIndex];
  const coverImageUrl = validImages[0]?.image;
  const currentImageUrl = currentImage?.image;

  const handleImageLoad = (imageUrl: string) => {
    setLoadedImages((previous) => new Set(previous).add(imageUrl));
  };

  const handlePrevious = () => {
    setCurrentIndex((prev) =>
      prev === 0 ? validImages.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setCurrentIndex((prev) =>
      prev === validImages.length - 1 ? 0 : prev + 1
    );
  };

  if (validImages.length === 0) {
    return (
      <div className="w-full aspect-video bg-gray-900 rounded-lg flex items-center justify-center">
        <p className="text-gray-400">No images available</p>
      </div>
    );
  } 
 
  return (
    <>
      {coverImageUrl && <link rel="preload" as="image" href={coverImageUrl} fetchPriority="high" />}
      <div className="w-full space-y-4">
      {/* Main Image */}
      <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden group cursor-pointer"
        onClick={() => setIsFullscreen(true)}>
        <img
          src={currentImageUrl}
          alt={`${title} - Image ${currentIndex + 1}`}
          loading="eager"
          fetchPriority={currentIndex === 0 ? "high" : "auto"}
          decoding="async"
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            currentImageUrl && loadedImages.has(currentImageUrl) ? "opacity-100 blur-0" : "scale-105 opacity-70 blur-xl"
          }`}
          onLoad={() => currentImageUrl && handleImageLoad(currentImageUrl)}
        />
        {!currentImageUrl || !loadedImages.has(currentImageUrl) ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-slate-900/10" /> : null}

        {/* Navigation arrows */}
        {validImages.length > 1 && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handlePrevious();
              }}
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        {/* Zoom indicator */}
        <div className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
          <ZoomIn size={16} />
        </div>
      </div>

      {/* Thumbnail Strip */}
      {validImages.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {validImages.map((img, idx) => (
            <button
              key={img.id}
              onClick={() => setCurrentIndex(idx)}
              className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden transition-all ${
                idx === currentIndex
                  ? "ring-2 ring-blue-500 scale-105"
                  : "opacity-60 hover:opacity-100"
              }`}
            >
              <img
                src={img.image}
                alt={`Thumbnail ${idx + 1}`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
                onError={(e) => {
                  const img = e.currentTarget as HTMLImageElement;
                  img.src = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDIwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIyMDAiIGhlaWdodD0iMjAwIiBmaWxsPSIjMzc0MTUxIi8+Cjx0ZXh0IHg9IjEwMCIgeT0iMTAwIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTIiIGZpbGw9IiM5Q0E0QUYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5ObyBJbWFnZTwvdGV4dD4KPC9zdmc+";
                }}
              />
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Modal */}
      {isFullscreen && (
        <div
          className="fixed inset-0 bg-black z-50 flex items-center justify-center"
          onClick={() => setIsFullscreen(false)}
        >
          <button
            className="absolute top-4 right-4 bg-white/20 hover:bg-white/40 p-2 rounded-lg"
            onClick={() => setIsFullscreen(false)}
          >
            <span className="text-white text-2xl">✕</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              handlePrevious();
            }}
            className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 p-3 rounded-full"
          >
            <ChevronLeft className="w-8 h-8 text-white" />
          </button>

          <img
            src={currentImageUrl}
            alt={`${title} - Fullscreen`}
            loading="lazy"
            decoding="async"
            className="max-w-4xl max-h-full object-contain"
            onClick={(e) => e.stopPropagation()}
            onError={(e) => {
              const img = e.currentTarget as HTMLImageElement;
              img.src = "/assets/images/hq720.jpg";
            }}
          />

          <button
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 p-3 rounded-full"
          >
            <ChevronRight className="w-8 h-8 text-white" />
          </button>

          <div className="absolute bottom-8 bg-black/50 backdrop-blur px-4 py-2 rounded-full text-white">
            {currentIndex + 1} / {validImages.length}
          </div>
        </div>
      )}
      </div>
    </>
  );
};
