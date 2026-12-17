import { Upload } from 'tus-js-client'

type StorageClient = {
  auth: { getSession: () => Promise<{ data: { session: { access_token: string } | null }, error: any }> }
}

const FALLBACK_URL = 'https://dipghrvabjpptxcbktqm.supabase.co'
const FALLBACK_KEY = 'sb_publishable_P3ec9bg29EBy5vQ7nsV3yQ_aqWb7Z33'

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
      chunkSize: 6 * 1024 * 1024,
      metadata: {
        bucketName,
        objectName,
        contentType: file.type || 'application/octet-stream',
        cacheControl: '3600',
      },
      onError: (uploadError) => reject(new Error(uploadError.message || 'Ngarkimi u ndërpre nga lidhja me Storage.')),
      onProgress: (bytesUploaded, bytesTotal) => {
        if (bytesTotal > 0) onProgress?.(Math.round((bytesUploaded / bytesTotal) * 100))
      },
      onSuccess: () => resolve(),
    })

    upload.findPreviousUploads()
      .then((previousUploads) => {
        if (previousUploads.length) upload.resumeFromPreviousUpload(previousUploads[0])
        upload.start()
      })
      .catch(reject)
  })
}
