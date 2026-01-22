import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import { Vault } from 'obsidian';
import InstagramReel from './instagramreel';

/**
 * Media information returned from Instagram
 */
interface MediaInfo {
    videoUrl: string;
    fileName: string;
    thumbnailUrl: string;
    caption: string;
    username: string;
    likes: number;
    comments: number;
    views: number;
    originalUrl: string;
}

/**
 * Request parameters for the fetch function
 */
interface RequestParams {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    throw?: boolean;
}

/**
 * Response from the fetch function
 */
interface RequestResponse {
    status: number;
    text: string;
    arrayBuffer: ArrayBuffer;
}

/**
 * Type for the request function (compatible with Obsidian's requestUrl)
 */
type RequestFunction = (params: RequestParams) => Promise<RequestResponse>;

/**
 * Create a Node.js https-based request function for use outside Obsidian
 * This bypasses CORS since it's a server-side request
 */
function nodeHttpsRequest(params: RequestParams): Promise<RequestResponse> {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(params.url);

        const options: https.RequestOptions = {
            hostname: urlObj.hostname,
            port: urlObj.port || 443,
            path: urlObj.pathname + urlObj.search,
            method: params.method || 'GET',
            headers: params.headers
        };

        const req = https.request(options, (res) => {
            const chunks: Buffer[] = [];

            res.on('data', (chunk: Buffer) => {
                chunks.push(chunk);
            });

            res.on('end', () => {
                const buffer = Buffer.concat(chunks);
                const arrayBuffer = buffer.buffer.slice(
                    buffer.byteOffset,
                    buffer.byteOffset + buffer.byteLength
                );

                resolve({
                    status: res.statusCode || 0,
                    text: buffer.toString('utf-8'),
                    arrayBuffer: arrayBuffer
                });
            });
        });

        req.on('error', (err) => {
            reject(err);
        });

        req.end();
    });
}

/**
 * Class to handle downloading Instagram reels using Obsidian's requestUrl API
 */
class ReelDownloader {
    private static readonly DEFAULT_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    private static readonly MOBILE_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

    private requestFn: RequestFunction;

    /**
     * Constructor
     * @param requestFn Optional custom request function (defaults to Obsidian's requestUrl or Node https)
     */
    constructor(requestFn?: RequestFunction) {
        if (requestFn) {
            this.requestFn = requestFn;
        } else {
            // Try to use Obsidian's requestUrl, fall back to Node https
            try {
                // eslint-disable-next-line @typescript-eslint/no-var-requires
                const { requestUrl } = require('obsidian');
                this.requestFn = requestUrl;
            } catch {
                // Fallback to Node https for testing or non-Obsidian environments
                console.log("Using Node")
                this.requestFn = nodeHttpsRequest;
            }
        }
    }

    /**
     * Extract the shortcode from an Instagram URL
     * @param url Instagram URL
     * @returns Shortcode
     */
    private extractShortcode(url: string): string {
        if (!url.includes('instagram.com')) {
            throw new Error(`Not an Instagram URL: ${url}`);
        }

        const parsedUrl = new URL(url);
        const urlPath = parsedUrl.pathname;

        // Remove trailing slash if exists
        const cleanPath = urlPath.endsWith('/') ? urlPath.slice(0, -1) : urlPath;

        // Get the segments of the path
        const segments = cleanPath.split('/');

        // Handle different Instagram URL formats
        // Format: instagram.com/p/{shortcode}
        // Format: instagram.com/reel/{shortcode}
        // Format: instagram.com/tv/{shortcode}
        if (segments.length >= 3) {
            const pathType = segments[segments.length - 2];
            const shortcode = segments[segments.length - 1];
            if (pathType && shortcode && ['p', 'reel', 'tv'].includes(pathType)) {
                return shortcode;
            }
        }

        throw new Error(`Could not extract shortcode from URL: ${url}. Please use a direct link to an Instagram post, reel, or TV.`);
    }

    /**
     * Get media information from an Instagram reel URL
     * @param url Instagram reel URL
     * @returns Media information
     */
    private async getMediaInfo(url: string): Promise<MediaInfo> {
        const shortcode = this.extractShortcode(url);

        // Try different URL formats to increase chances of success
        const urlFormats = [
            { url: `https://www.instagram.com/p/${shortcode}/`, userAgent: ReelDownloader.DEFAULT_USER_AGENT },
            { url: `https://www.instagram.com/reel/${shortcode}/`, userAgent: ReelDownloader.DEFAULT_USER_AGENT },
            { url: `https://www.instagram.com/p/${shortcode}/`, userAgent: ReelDownloader.MOBILE_USER_AGENT },
            { url: `https://www.instagram.com/reel/${shortcode}/?__a=1&__d=dis`, userAgent: ReelDownloader.MOBILE_USER_AGENT }
        ];

        let responseText = '';
        let successUrl = '';

        // Try each URL format until one works
        for (const { url: formatUrl, userAgent } of urlFormats) {
            try {
                const response = await this.requestFn({
                    url: formatUrl,
                    method: 'GET',
                    headers: {
                        'User-Agent': userAgent,
                        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                        'Accept-Language': 'en-US,en;q=0.5',
                        'Cache-Control': 'no-cache',
                        'Pragma': 'no-cache',
                        'Referer': 'https://www.instagram.com/',
                        'sec-fetch-dest': 'document',
                        'sec-fetch-mode': 'navigate',
                        'sec-fetch-site': 'same-origin',
                        'sec-fetch-user': '?1',
                        'upgrade-insecure-requests': '1'
                    },
                    throw: false
                });

                if (response.status === 200) {
                    responseText = response.text;
                    successUrl = formatUrl;
                    break;
                }
            } catch (err) {
                // Continue to the next URL format
            }
        }

        if (!responseText || !successUrl) {
            throw new Error(`Failed to fetch Instagram content for shortcode: ${shortcode}`);
        }

        // Try to extract video URL and metadata
        let videoUrl = '';
        let thumbnailUrl = '';
        let caption = '';
        let username = '';
        let likes = 0;
        let comments = 0;
        let views = 0;

        // Extract individual fields using regex patterns
        const videoUrlMatch = responseText.match(/"video_versions":\[{"width":\d+,"height":\d+,"url":"([^"]+)"/);
        const likeCountMatch = responseText.match(/"like_count":(\d+)/);
        const commentCountMatch = responseText.match(/"comment_count":(\d+)/);
        const viewCountMatch = responseText.match(/"view_count":(\d+)/);
        const usernameMatch = responseText.match(/"username":"([^"]+)"/);
        const captionMatch = responseText.match(/"caption":{"text":"([^"]*)"/);

        if (videoUrlMatch && videoUrlMatch[1]) {
            videoUrl = videoUrlMatch[1];
            // Clean up escaped characters
            videoUrl = videoUrl
                .replace(/\\u0026/g, '&')
                .replace(/\\u003D/g, '=')
                .replace(/\\\//g, '/')
                .replace(/\\"/g, '"')
                .replace(/\\u00253D/g, '=');

            likes = likeCountMatch?.[1] ? parseInt(likeCountMatch[1]) : 0;
            comments = commentCountMatch?.[1] ? parseInt(commentCountMatch[1]) : 0;
            views = viewCountMatch?.[1] ? parseInt(viewCountMatch[1]) : 0;
            username = usernameMatch?.[1] ?? '';
            caption = captionMatch?.[1] ?? '';
        }

        // Fallback: Try other patterns if video_versions didn't work
        if (!videoUrl) {
            const directVideoUrlPatterns = [
                /"video_url":"(https:\/\/[^"]+)"/,
                /property="og:video" content="(https:\/\/[^"]+)"/,
                /"playable_url":"(https:\/\/[^"]+)"/,
                /"src":"(https:\/\/[^"]+\.mp4[^"]*)"/
            ];

            for (const pattern of directVideoUrlPatterns) {
                const match = responseText.match(pattern);
                if (match && match[1]) {
                    videoUrl = match[1]
                        .replace(/\\u0026/g, '&')
                        .replace(/\\u003D/g, '=')
                        .replace(/\\\//g, '/')
                        .replace(/\\"/g, '"');
                    break;
                }
            }
        }

        // Try additional patterns for video URL
        if (!videoUrl) {
            const videoPatterns = [
                /"video_versions":\[\{[^\}]*"url":"([^"]+)"/i,
                /"url":"(https:\/\/[^"]+\.mp4[^"]*)"/i,
                /url":"(https:\/\/[^"]+\.mp4[^"]*)"/i,
                /"url":\s*"([^"]+\.mp4[^"]*)"/i,
                /"contentUrl":"([^"]+\.mp4[^"]*)"/i
            ];

            for (const pattern of videoPatterns) {
                const match = responseText.match(pattern);
                if (match && match[1]) {
                    videoUrl = match[1]
                        .replace(/\\u0025/g, '%')
                        .replace(/\\u002F/g, '/')
                        .replace(/\\u003A/g, ':')
                        .replace(/\\u003F/g, '?')
                        .replace(/\\u003D/g, '=')
                        .replace(/\\u0026/g, '&');
                    break;
                }
            }
        }

        if (!videoUrl) {
            throw new Error('Could not find video URL in Instagram response. ' +
                'This could be due to: ' +
                '1. The post is not a video/reel ' +
                '2. The post is private ' +
                '3. Instagram has changed their API structure ' +
                'Please ensure you are using a public video/reel URL.');
        }

        return {
            videoUrl,
            fileName: `${shortcode}.mp4`,
            thumbnailUrl,
            caption,
            username,
            likes,
            comments,
            views,
            originalUrl: url
        };
    }

    /**
     * Download a file from a URL
     * @param url URL to download from
     * @param filePath Path to save the file
     */
    private async downloadFile(url: string): Promise<ArrayBuffer> {

            const response = await this.requestFn({
            url: url,
            method: 'GET',
            headers: {
                'Accept': '*/*',
                'Accept-Language': 'en-US,en;q=0.9',
                'Referer': 'https://www.instagram.com/',
                'Origin': 'https://www.instagram.com',
                'Connection': 'keep-alive',
                'Pragma': 'no-cache',
                'Cache-Control': 'no-cache'
            },
            throw: false
            });

            if (response.status !== 200) {
                throw new Error(`Failed to download file: Server responded with status ${response.status}`);
            }

            return response.arrayBuffer;
        
    }

    /**
     * Download a reel from Instagram
     * @param url Instagram reel URL
     * @param location Directory to save the downloaded file
     * @returns Path to the downloaded file
     */
    async downloadReel(url: string): Promise<InstagramReel> {
        let mediaInfo = await this.getMediaInfo(url);
        let buffer = await this.downloadFile(mediaInfo.videoUrl)
        let reel: InstagramReel = {
            buffer:buffer,
            fileName:mediaInfo.fileName
        } 
        // Download the video file
        return reel;

    }
}

export default ReelDownloader;
