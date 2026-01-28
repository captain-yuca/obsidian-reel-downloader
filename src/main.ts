import {App, Editor, MarkdownView, Modal, Notice, Plugin} from 'obsidian';
import {DEFAULT_SETTINGS, ReelDownloaderSettings as ReelDownloaderPluginSettings, ReelDownloaderSettingTab} from "./settings";
import ReelDownloader from 'lib/ReelDownloader';
import ObsidianReelStorage from 'lib/ObsidianReelStorage';
import { getErrorMessage } from 'utils';

// Remember to rename these classes and interfaces!

function generateHTMLforReel(reelPath:string, width:number): string{
	const html = `<video src="${reelPath}" width="${width}" controls ></video>`;
	return html;
}


export default class ReelDownloaderPlugin extends Plugin {
	settings: ReelDownloaderPluginSettings;

	async onload() {
		await this.loadSettings();
		// This adds an editor command that can perform some operation on the current editor instance
		this.addCommand({
			id: 'download-reel',
			name: 'Download reel and replace',
			editorCallback: async (editor: Editor, view: MarkdownView) => {

				let downloadFolderPath = this.settings.reelDownloadFolderPath;
				let line = editor.getSelection();
				let downloader = new ReelDownloader();
				let storage = new ObsidianReelStorage(this.app.vault)

				try{
					let downloadFolder = await storage.createFolderIfNotExist(downloadFolderPath);

					let reel = await downloader.downloadReel(line);

					let reelPath = storage.generatePath(reel.fileName, downloadFolder.path);
					if(storage.doesReelExist(reelPath)){
						new Notice(`Reel already exists in "${downloadFolder.path}", will not download again.`, 3000);
					} 
					else{
						await storage.storeBufferAsReel(reel.buffer,reelPath);
					}
					let reelHtml = generateHTMLforReel(reelPath, 200)
					editor.replaceSelection(reelHtml);
				} catch(err){
					let errorMessage = getErrorMessage(err);
					new Notice(`ERROR: ${errorMessage}`, 5000);
					
				}
				


			}
		});
		this.addSettingTab(new ReelDownloaderSettingTab(this.app, this));
	}

	onunload() {
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData() as Partial<ReelDownloaderPluginSettings>);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
