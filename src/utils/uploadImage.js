// src/utils/uploadImage.js
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { storage } from "../config/firebase";

/**
 * Sube una imagen a Firebase Storage usando blob y muestra progreso
 * @param {string} uri - URI de la imagen
 * @param {string} fileName - Nombre del archivo en Storage
 * @param {function} onProgress - Callback opcional (0-100%)
 * @returns {Promise<string>} URL de la imagen subida
 */
export const uploadImage = async (uri, fileName, onProgress) => {
  // Convierte URI a blob
  const response = await fetch(uri);
  const blob = await response.blob();

  const storageRef = ref(storage, `profilePictures/${fileName}`);
  const uploadTask = uploadBytesResumable(storageRef, blob);

  return new Promise((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot) => {
        if (onProgress) {
          const progress =
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          onProgress(progress);
        }
      },
      (error) => reject(error),
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        resolve(downloadURL);
      }
    );
  });
};
