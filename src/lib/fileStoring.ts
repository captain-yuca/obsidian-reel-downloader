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

    
    public generatePath(fileName:string, location:string): string{
        // Generate unique filename to avoid overwriting
        let filePath = path.join(location, fileName);
        let counter = 1;

        const ext = path.extname(fileName);
        const name = path.basename(fileName, ext);

        while (fs.existsSync(filePath)) {
            fileName = `${name}_${counter}${ext}`;
            filePath = path.join(location, fileName);
            counter++;
        }

        return filePath;

    }

    public doesReelExist(filePath:string): boolean{
        return this.vault.getFileByPath(filePath)!==null;
    }


    public async storeBufferAsReel(reelBuffer:ArrayBuffer, filePath:string): Promise<void>{
        await this.vault.createBinary(filePath, reelBuffer);
    }
}