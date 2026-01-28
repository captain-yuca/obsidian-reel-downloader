import {afterEach, describe, expect, test,} from '@jest/globals';
import path from 'node:path';
import fs from 'fs';
import ReelDownloader from "../../src/lib/ReelDownloader";

const reelStorageLocation = `${path.resolve(__dirname)}/downloads`
const instagramReelURL = "https://www.instagram.com/reel/DRs1QX3kfJN";

test('gets reel', async () => {
    // const downloader = new ReelDownloader();
    // const response:string = await downloader.downloadReel(instagramReelURL, reelStorageLocation);
    // console.log(reelStorageLocation)

    // expect(response).toMatch(/^(.*\/)?(?:$|(.+?)(?:(\\.(mp4)$)|$))/);
    // expect(fs.existsSync(response)).toBe(true);
});

afterEach(() => {
    // fs.rmSync(reelStorageLocation, { recursive: true, force: true });
});