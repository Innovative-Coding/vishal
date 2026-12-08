import { motion, useReducedMotion } from "framer-motion";
import { BRAND_LOGO_URL } from "@/assets/brandImages";

type BrandLoaderProps = {
  label: string;
  className?: string;
  fullScreen?: boolean;
  overlay?: boolean;
};

const BrandLoader = ({ label, className = "", fullScreen = false, overlay = false }: BrandLoaderProps) => {
  const reduceMotion = useReducedMotion();

  return (
    <div role="status" aria-live="polite" className={`flex ${overlay ? "fixed inset-0 z-[100] bg-white/85 backdrop-blur-sm" : fullScreen ? "min-h-screen" : "min-h-[calc(100vh-4rem)] bg-[#f8faf7]"} flex-col items-center justify-center gap-5 px-5 text-center ${className}`}>
      <motion.img
        src={BRAND_LOGO_URL}
        alt="Rooista"
        className="h-24 w-24 object-contain sm:h-28 sm:w-28"
        animate={reduceMotion ? { y: 0 } : { y: [0, -6, 0] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="flex h-5 items-end gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <motion.span
            key={index}
            className="h-3 w-1.5 origin-bottom rounded-full bg-[#f45b1c]"
            animate={reduceMotion ? { opacity: 0.7 } : { scaleY: [0.45, 1, 0.45], opacity: [0.45, 1, 0.45] }}
            transition={{ duration: 0.8, delay: index * 0.14, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
      </div>
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
};

export default BrandLoader;