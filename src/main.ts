import {App, Editor, MarkdownView, Modal, Notice, Plugin} from 'obsidian';
import {DEFAULT_SETTINGS, MyPluginSettings as ReelDownloaderPluginSettings, SampleSettingTab} from "./settings";
import ReelDownloader from 'lib/reelDownloader';
import ObsidianReelStorage from 'lib/fileStoring';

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

				let folderName = "./downloads";
				let line = editor.getSelection();
				let downloader = new ReelDownloader();
				let storer = new ObsidianReelStorage(this.app.vault)

				const folder = this.app.vault.getFolderByPath(folderName);
				if (!folder) {
					this.app.vault.createFolder(folderName);
				}
				let reel = await downloader.downloadReel(line);

				let reelPath = storer.generatePath(reel.fileName, folderName);
				if(storer.doesReelExist(reelPath)){
					new Notice(`Reel already exists in "${folderName}", will not download again.`, 3000);
				} 
				else{
					await storer.storeBufferAsReel(reel.buffer,reelPath);
				}
				let reelHtml = generateHTMLforReel(reelPath, 200)
				editor.replaceSelection(reelHtml);
			}
		});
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
