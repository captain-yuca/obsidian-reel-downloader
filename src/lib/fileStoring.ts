import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import { Vault } from 'obsidian';
import InstagramReel from './instagramreel';


export default  class ObsidianReelStorage{
    private vault:Vault;

    constructor(vault:Vault) {
            this.vault=vault;
        }


    public async storeBufferAsReel(reelBuffer:InstagramReel, location:string): Promise<string>{

        
        // Generate unique filename to avoid overwriting
        let fileName = reelBuffer.fileName;
        let filePath = path.join(location, fileName);
        let counter = 1;

        const ext = path.extname(fileName);
        const name = path.basename(fileName, ext);

        while (fs.existsSync(filePath)) {
            fileName = `${name}_${counter}${ext}`;
            filePath = path.join(location, fileName);
            counter++;
        }

        console.log(filePath)

        await this.vault.createBinary(filePath, reelBuffer.buffer);

        return filePath;
    }
}