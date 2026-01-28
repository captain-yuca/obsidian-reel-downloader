import * as path from 'path';
import { TFolder, Vault } from 'obsidian';


export default  class ObsidianReelStorage{
    private vault:Vault;

    constructor(vault:Vault) {
            this.vault=vault;
        }

    
    public generatePath(fileName:string, location:string): string{
        // Generate unique filename to avoid overwriting
        let filePath = path.join(location, fileName);
        return filePath;

    }

    public doesReelExist(filePath:string): boolean{
        return this.vault.getFileByPath(filePath)!==null;
    }

    public async createFolderIfNotExist(folderPath:string):Promise<TFolder>{
        let downloadFolder = this.vault.getFolderByPath(folderPath);
            if (downloadFolder === null) {
                downloadFolder = await this.vault.createFolder(folderPath);
            }
        return downloadFolder;
    }


    public async storeBufferAsReel(reelBuffer:ArrayBuffer, filePath:string): Promise<void>{
        await this.vault.createBinary(filePath, reelBuffer);
    }
}