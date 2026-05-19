import {
    S3Client,
    PutObjectCommand,
    ListObjectsV2Command,
    DeleteObjectsCommand,
    GetObjectCommand,
} from '@aws-sdk/client-s3';

// Lazy singleton so this module can be imported before .env is loaded.
let _client: S3Client | undefined;
function s3(): S3Client {
    if (!_client) {
        const region = process.env.AWS_REGION;
        if (!region) throw new Error('AWS_REGION env var is required');
        _client = new S3Client({ region });
    }
    return _client;
}

export async function uploadObject(args: {
    bucket: string;
    key: string;
    body: Buffer;
    contentType: string;
    cacheControl?: string;
}): Promise<void> {
    await s3().send(
        new PutObjectCommand({
            Bucket: args.bucket,
            Key: args.key,
            Body: args.body,
            ContentType: args.contentType,
            CacheControl: args.cacheControl ?? 'public, max-age=31536000, immutable',
        }),
    );
}

export async function listPrefixKeys(bucket: string, prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let continuationToken: string | undefined;
    do {
        const res = await s3().send(
            new ListObjectsV2Command({
                Bucket: bucket,
                Prefix: prefix,
                ContinuationToken: continuationToken,
            }),
        );
        for (const obj of res.Contents ?? []) {
            if (obj.Key) keys.push(obj.Key);
        }
        continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (continuationToken);
    return keys;
}

export async function deletePrefix(bucket: string, prefix: string): Promise<number> {
    const keys = await listPrefixKeys(bucket, prefix);
    if (keys.length === 0) return 0;
    let deleted = 0;
    for (let i = 0; i < keys.length; i += 1000) {
        const batch = keys.slice(i, i + 1000);
        const res = await s3().send(
            new DeleteObjectsCommand({
                Bucket: bucket,
                Delete: { Objects: batch.map((Key) => ({ Key })) },
            }),
        );
        deleted += res.Deleted?.length ?? 0;
    }
    return deleted;
}

export async function getObjectIfExists(bucket: string, key: string): Promise<Buffer | null> {
    try {
        const res = await s3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));

        const body = res.Body;
        if (!body) return null;
        const chunks: Buffer[] = [];
        for await (const chunk of body as AsyncIterable<Buffer>) {
            chunks.push(chunk);
        }
        return Buffer.concat(chunks);
    } catch (err: unknown) {
        const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
        if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404) return null;
        throw err;
    }
}
