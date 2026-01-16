import imageCompression from 'browser-image-compression';

interface CompressionOptions {
  maxSizeMB?: number;
  maxWidthOrHeight?: number;
  useWebWorker?: boolean;
}

/**
 * Compress image files to reduce size
 */
export const compressImage = async (
  file: File,
  options: CompressionOptions = {}
): Promise<File> => {
  // Only compress image files
  if (!file.type.startsWith('image/')) {
    return file;
  }

  const defaultOptions = {
    maxSizeMB: 1, // Maximum file size in MB
    maxWidthOrHeight: 1920, // Maximum width or height
    useWebWorker: true,
    ...options,
  };

  try {
    const compressedFile = await imageCompression(file, defaultOptions);
    
    // Always preserve the original filename - browser-image-compression
    // often returns files with "blob" or other generic names
    // Check if the filename was preserved, if not, create a new File with original name
    const needsRename = !compressedFile.name || 
                        compressedFile.name === 'blob' || 
                        compressedFile.name.startsWith('blob.') ||
                        compressedFile.name !== file.name;
    
    const finalFile = needsRename
      ? new File([compressedFile], file.name, { 
          type: compressedFile.type || file.type,
          lastModified: file.lastModified 
        })
      : compressedFile;
    
    console.log(
      `Compressed ${file.name}: ${(file.size / 1024 / 1024).toFixed(2)}MB -> ${(finalFile.size / 1024 / 1024).toFixed(2)}MB`
    );
    return finalFile;
  } catch (error) {
    console.error('Image compression failed:', error);
    // Return original file if compression fails
    return file;
  }
};

/**
 * Compress any file (images are compressed, other files are returned as-is)
 */
export const compressFile = async (
  file: File,
  options: CompressionOptions = {}
): Promise<File> => {
  if (file.type.startsWith('image/')) {
    return compressImage(file, options);
  }
  // For non-image files, return as-is
  return file;
};

/**
 * Compress multiple files
 */
export const compressFiles = async (
  files: File[],
  options: CompressionOptions = {}
): Promise<File[]> => {
  return Promise.all(files.map(file => compressFile(file, options)));
};

