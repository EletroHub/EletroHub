import { Upload } from 'tus-js-client'

type StorageClient = {
  auth: { getSession: () => Promise<{ data: { session: { access_token: string } | null }, error: any }> }
  storage: {
    from: (bucket: string) => {
      upload: (path: string, file: File, options: { contentType: string; cacheControl: string; upsert: boolean }) => Promise<{ error: any }>
    }
  }
}

const FALLBACK_URL = 'https://dipghrvabjpptxcbktqm.supabase.co'
const FALLBACK_KEY = 'sb_publishable_P3ec9bg29EBy5vQ7nsV3yQ_aqWb7Z33'
const RESUMABLE_THRESHOLD = 6 * 1024 * 1024

export async function uploadStorageFile(
  client: StorageClient,
  bucketName: string,
  objectName: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  const { data, error } = await client.auth.getSession()
  if (error) throw new Error('Nuk u verifikua sesioni i administratorit: ' + error.message)
  if (!data.session?.access_token) throw new Error('Sesioni ka skaduar. Dil dhe hyr përsëri në llogarinë Admin.')

  const contentType = file.type || 'application/octet-stream'

  // Supabase recommends standard uploads for small files. This also avoids
  // unnecessary TUS session creation for the many small thesis photographs.
  if (file.size <= RESUMABLE_THRESHOLD) {
    const { error: uploadError } = await client.storage.from(bucketName).upload(objectName, file, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    })
    if (uploadError) {
      const message = uploadError.message || 'Ngarkimi i skedarit dështoi.'
      if (/already exists|duplicate|409/i.test(message)) {
        throw new Error('Ky skedar ekziston tashmë në këtë vendndodhje. Provo përsëri publikimin; nuk u mbishkrua asnjë skedar.')
      }
      throw new Error('Supabase Storage: ' + message)
    }
    onProgress?.(100)
    return
  }

  const configuredUrl = import.meta.env.VITE_SUPABASE_URL || FALLBACK_URL
  const projectHost = new URL(configuredUrl).hostname
  const projectRef = projectHost.split('.')[0]
  if (!projectRef) throw new Error('Adresa e Supabase nuk është konfiguruar saktë.')

  const apiKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || FALLBACK_KEY
  const endpoint = `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`

  await new Promise<void>((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        authorization: `Bearer ${data.session!.access_token}`,
        apikey: apiKey,
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: RESUMABLE_THRESHOLD,
      metadata: {
        bucketName,
        objectName,
        contentType,
        cacheControl: '3600',
      },
      onError: (uploadError) => {
        const detail = uploadError?.message && uploadError.message !== '[object ProgressEvent]'
          ? uploadError.message
          : 'Lidhja me Supabase Storage u ndërpre para se serveri të kthente përgjigje. Kontrollo lidhjen dhe provo përsëri.'
        reject(new Error('Ngarkimi i madh (TUS) dështoi: ' + detail))
      },
      onProgress: (bytesUploaded, bytesTotal) => {
        if (bytesTotal > 0) onProgress?.(Math.round((bytesUploaded / bytesTotal) * 100))
      },
      onSuccess: () => resolve(),
    })

    // Do not resume a previous upload by the default file-only fingerprint:
    // the same photo can be published to several branches with different paths.
    // Reusing that URL can attach a retry to the wrong object and trigger 409.
    upload.start()
  })
}
