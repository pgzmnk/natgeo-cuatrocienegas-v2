import { NextRequest, NextResponse } from 'next/server';

interface ApiResponse {
  success: boolean;
  message?: string;
  error?: {
    name: string;
    message: string;
    code?: string;
  };
}

const REGION_MAP: Record<string, string> = {
  'geoml-fused': 'us-west-2',
  'your-other-bucket': 'us-east-1',
};

const IMAGE_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=31536000, immutable', // 1 year cache
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// Route segment config for App Router
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function convertHttpsToS3Url(url: string): string {
  // Check if it's already in s3:// format
  if (url.startsWith('s3://')) {
    return url;
  }

  // Convert HTTPS S3 URL to s3:// format
  // Example: https://geoml-fused.s3.us-west-2.amazonaws.com/images/natgeo_media/3d_sequence_1/image.jpg
  // Should become: s3://geoml-fused/images/natgeo_media/3d_sequence_1/image.jpg
  const httpsMatch = url.match(/^https:\/\/([^.]+)\.s3\.([^.]+)\.amazonaws\.com\/(.*)$/);
  if (httpsMatch) {
    const [, bucketName, , path] = httpsMatch;
    return `s3://${bucketName}/${path}`;
  }

  // If it doesn't match any known format, return as is
  return url;
}

async function detectBucketRegion(bucketName: string): Promise<string> {
  const regions = ['us-west-2', 'us-east-1', 'eu-west-1', 'ap-southeast-1'];
  
  const checkPromises = regions.map(async (region) => {
    try {
      const testUrl = `https://${bucketName}.s3.${region}.amazonaws.com/`;
      const response = await fetch(testUrl, { 
        method: 'HEAD',
        signal: AbortSignal.timeout(2000)
      });
      if (response.ok || response.status === 403) {
        return region;
      }
      return null;
    } catch {
      return null;
    }
  });
  
  const results = await Promise.allSettled(checkPromises);
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      return result.value;
    }
  }
  
  return 'us-west-2';
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bucketPath = searchParams.get('bucketPath');

    if (!bucketPath) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: 'bucketPath query parameter is required (e.g., s3://bucket-name/path/to/image.jpg or https://bucket.s3.region.amazonaws.com/path/to/image.jpg)'
        },
        { status: 400 }
      );
    }

    const decodedPath = decodeURIComponent(bucketPath);
    const convertedPath = convertHttpsToS3Url(decodedPath);
    const s3UrlMatch = convertedPath.match(/^s3:\/\/([^\/]+)\/(.*)$/);

    if (!s3UrlMatch) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: 'Invalid S3 URL format. Expected: s3://bucket-name/path/to/image.jpg or https://bucket.s3.region.amazonaws.com/path/to/image.jpg',
          error: {
            name: 'InvalidFormat',
            message: `Received: ${decodedPath}, Converted: ${convertedPath}`,
            code: 'INVALID_FORMAT'
          }
        },
        { status: 400 }
      );
    }

    const [, bucketName, objectKey] = s3UrlMatch;
    const region = REGION_MAP[bucketName] || await detectBucketRegion(bucketName);
    const imageUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${objectKey}`;

    const imageResponse = await fetch(imageUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(60000), // Increase timeout to 60s for large images
      cache: 'force-cache',
      next: { revalidate: 31536000 } // 1 year cache in Next.js
    });

    if (!imageResponse.ok) {
      const statusCode = imageResponse.status;
      const errorMap: Record<number, ApiResponse> = {
        404: {
          success: false,
          message: 'Image not found',
          error: {
            name: 'NotFound',
            message: `Object not found: ${objectKey}`,
            code: 'NOT_FOUND'
          }
        },
        403: {
          success: false,
          message: 'Access denied',
          error: {
            name: 'AccessDenied',
            message: 'Bucket or object is not publicly accessible',
            code: 'ACCESS_DENIED'
          }
        }
      };

      return NextResponse.json<ApiResponse>(
        errorMap[statusCode] || {
          success: false,
          message: `HTTP ${statusCode}`,
          error: {
            name: 'HTTPError',
            message: imageResponse.statusText,
            code: `HTTP_${statusCode}`
          }
        },
        { status: statusCode }
      );
    }

    const imageBuffer = await imageResponse.arrayBuffer();
    const contentType = imageResponse.headers.get('content-type') || 'application/octet-stream';

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        ...IMAGE_CACHE_HEADERS,
        ...(imageResponse.headers.get('etag') && { 'ETag': imageResponse.headers.get('etag')! })
      },
    });

  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: 'Request timeout',
          error: {
            name: 'Timeout',
            message: 'Request timed out after 30 seconds',
            code: 'TIMEOUT'
          }
        },
        { status: 408 }
      );
    }

    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: 'Error fetching image',
        error: {
          name: error instanceof Error ? error.name : 'UnknownError',
          message: error instanceof Error ? error.message : 'An unexpected error occurred',
          code: 'FETCH_ERROR'
        }
      },
      { status: 500 }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: IMAGE_CACHE_HEADERS,
  });
}