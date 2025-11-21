import { NextRequest, NextResponse } from 'next/server';

interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    name: string;
    message: string;
    code?: string;
  };
  count?: number;
  bucketPath?: string;
  bucket?: string;
  prefix?: string;
}

interface ImageData {
  id: number;
  url: string;
  bucketImagePath: string;
  filename: string;
}

interface S3Object {
  Key: string;
  Size?: string;
  LastModified?: string;
}

interface ParsedXMLResponse {
  Contents: S3Object[];
  IsTruncated: boolean;
  NextContinuationToken?: string;
}

// Increase body size limit for large responses
export const config = {
  api: {
    responseLimit: '10mb',
  },
};

const REGION_MAP: Record<string, string> = {
  'geoml-fused': 'us-west-2',
  'your-other-bucket': 'us-east-1',
};

function parseS3XMLResponse(xmlText: string): ParsedXMLResponse {
  const contents: S3Object[] = [];
  
  const contentsRegex = /<Contents>[\s\S]*?<\/Contents>/g;
  const contentsMatches = xmlText.match(contentsRegex);
  
  if (contentsMatches) {
    contentsMatches.forEach(contentBlock => {
      const keyMatch = contentBlock.match(/<Key>(.*?)<\/Key>/);
      const sizeMatch = contentBlock.match(/<Size>(.*?)<\/Size>/);
      const lastModifiedMatch = contentBlock.match(/<LastModified>(.*?)<\/LastModified>/);
      
      if (keyMatch?.[1]) {
        contents.push({
          Key: decodeURIComponent(keyMatch[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')),
          Size: sizeMatch?.[1],
          LastModified: lastModifiedMatch?.[1]
        });
      }
    });
  }
  
  const isTruncatedMatch = xmlText.match(/<IsTruncated>(.*?)<\/IsTruncated>/);
  const nextTokenMatch = xmlText.match(/<NextContinuationToken>(.*?)<\/NextContinuationToken>/);
  
  return {
    Contents: contents,
    IsTruncated: isTruncatedMatch?.[1] === 'true',
    NextContinuationToken: nextTokenMatch?.[1]
  };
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

async function listS3ObjectsHTTP(
  bucketName: string, 
  prefix: string, 
  region: string,
  maxKeys: number = 1000,
  continuationToken?: string
): Promise<ParsedXMLResponse> {
  let url = `https://${bucketName}.s3.${region}.amazonaws.com/?list-type=2&prefix=${encodeURIComponent(prefix)}&max-keys=${maxKeys}`;
  
  if (continuationToken) {
    url += `&continuation-token=${encodeURIComponent(continuationToken)}`;
  }
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/xml',
    },
    signal: AbortSignal.timeout(30000), // Increase timeout to 30s
    cache: 'force-cache',
    next: { revalidate: 86400 } // Cache for 24 hours
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Bucket not found');
    }
    if (response.status === 403) {
      throw new Error('Access denied - bucket may not be public');
    }
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const xmlText = await response.text();
  return parseS3XMLResponse(xmlText);
}

async function getAllS3Objects(
  bucketName: string,
  prefix: string,
  region: string,
  maxTotal: number = 1000
): Promise<S3Object[]> {
  const allObjects: S3Object[] = [];
  let continuationToken: string | undefined;
  let hasMore = true;
  
  while (hasMore && allObjects.length < maxTotal) {
    const response = await listS3ObjectsHTTP(
      bucketName, 
      prefix, 
      region, 
      Math.min(1000, maxTotal - allObjects.length),
      continuationToken
    );
    
    allObjects.push(...response.Contents);
    hasMore = response.IsTruncated;
    continuationToken = response.NextContinuationToken;
  }
  
  return allObjects;
}

function convertHttpsToS3Url(url: string): string {
  // Check if it's already in s3:// format
  if (url.startsWith('s3://')) {
    return url;
  }

  // Convert HTTPS S3 URL to s3:// format
  // Example: https://geoml-fused.s3.us-west-2.amazonaws.com/images/natgeo_media/3d_sequence_1/
  // Should become: s3://geoml-fused/images/natgeo_media/3d_sequence_1/
  const httpsMatch = url.match(/^https:\/\/([^.]+)\.s3\.([^.]+)\.amazonaws\.com\/(.*)$/);
  if (httpsMatch) {
    const [, bucketName, , path] = httpsMatch;
    return `s3://${bucketName}/${path}`;
  }

  // If it doesn't match any known format, return as is
  return url;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bucketPath = searchParams.get('bucketPath');

    if (!bucketPath) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: 'bucketPath query parameter is required (e.g., s3://bucket-name/path/ or https://bucket.s3.region.amazonaws.com/path/)'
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
          message: 'Invalid S3 URL format. Expected: s3://bucket-name/path/ or https://bucket.s3.region.amazonaws.com/path/',
          error: {
            name: 'InvalidFormat',
            message: `Received: ${decodedPath}, Converted: ${convertedPath}`,
            code: 'INVALID_FORMAT'
          }
        },
        { status: 400 }
      );
    }

    const [, bucketName, prefix] = s3UrlMatch;
    const region = REGION_MAP[bucketName] || await detectBucketRegion(bucketName);
    
    // Listing objects from bucket
    const objects = await getAllS3Objects(bucketName, prefix, region);

    if (objects.length === 0) {
      return NextResponse.json<ApiResponse<ImageData[]>>({
        success: true,
        count: 0,
        data: [],
        bucketPath: decodedPath,
        bucket: bucketName,
        prefix: prefix,
        message: 'No objects found in the specified path'
      });
    }

    const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg']);
    
    const images: ImageData[] = objects
      .filter((obj) => {
        const lowerKey = obj.Key.toLowerCase();
        const lastDot = lowerKey.lastIndexOf('.');
        if (lastDot === -1) return false;
        const extension = lowerKey.substring(lastDot);
        return imageExtensions.has(extension);
      })
      .sort((a, b) => {
        const aNum = a.Key.match(/(\d+)/g);
        const bNum = b.Key.match(/(\d+)/g);
        if (aNum && bNum) {
          const aLastNum = parseInt(aNum[aNum.length - 1], 10);
          const bLastNum = parseInt(bNum[bNum.length - 1], 10);
          if (!isNaN(aLastNum) && !isNaN(bLastNum)) {
            return aLastNum - bLastNum;
          }
        }
        return a.Key.localeCompare(b.Key, undefined, { numeric: true, sensitivity: 'base' });
      })
      .map((obj, index) => ({
        id: index + 1,
        url: `https://${bucketName}.s3.${region}.amazonaws.com/${obj.Key}`,
        bucketImagePath: `s3://${bucketName}/${obj.Key}`,
        filename: obj.Key.split('/').pop() || 'unknown'
      }));

    // Found images to return
    const response = NextResponse.json<ApiResponse<ImageData[]>>({
      success: true,
      count: images.length,
      data: images,
      bucketPath: convertedPath,
      bucket: bucketName,
      prefix: prefix
    });

    // Cache for 24 hours (image lists can change more frequently)
    response.headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');

    return response;

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    const statusCode = errorMessage.includes('not found') ? 404 : 
                      errorMessage.includes('denied') ? 403 : 500;
    
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: 'Error accessing S3 bucket',
        error: {
          name: error instanceof Error ? error.name : 'UnknownError',
          message: errorMessage,
          code: statusCode === 404 ? 'NOT_FOUND' : statusCode === 403 ? 'ACCESS_DENIED' : 'HTTP_ERROR'
        }
      },
      { status: statusCode }
    );
  }
}