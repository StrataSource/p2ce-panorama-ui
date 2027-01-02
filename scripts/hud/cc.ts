'use strict';

// caption helper class. current implementation does **not** require this
// but obviously we need to reimplement standard caption behavior
//
// sourcemods can do fancier stuff for themselves, though, like in-world
// captions...
class CaptionEntry {
	emitTime: number;
	// the belonging text panel
	panel: Label;
	backer: Panel;
	token: string;
	bIsLowPriority: boolean;
	bDelete: boolean;
	height: number;

	constructor(token: string, caption: Caption, emitTime: number) {
		this.bIsLowPriority = caption.bSFX || caption.bLowPriority;
		this.emitTime = emitTime;
		this.token = token;

		let style = `font-size: ${CloseCaptioning.settings.fontSize}px;`;
		switch (CloseCaptioning.settings.textAlign) {
			default:
			case 0:
				style += 'text-align: left;';
				break;

			case 1:
				style += 'text-align: center;';
				break;

			case 2:
				style += 'text-align: right;';
				break;
		}
		switch (CloseCaptioning.settings.fontType) {
			default:
			case 0:
				style += "font-family: 'Lexend';transform: translateY(-2px);";
				break;

			case 1:
				style += "font-family: 'Univers LT Std 47 Cn Lt';letter-spacing: 1px;";
				break;

			case 2:
				style += `font-family: 'GorDIN';font-weight: semi-bold;line-height: ${Math.ceil((CloseCaptioning.settings.fontSize / 20) * 23)}px;transform: translateY(1px);`;
				break;

			case 3:
				style += "font-family: 'Verdana';letter-spacing: -1px;";
				break;

			case 4:
				style += "font-family: 'Noto Sans';transform: translateY(1px);";
				break;

			case 5:
				style += "font-family: 'Stratum2';";
				break;
		}
		
		if (CloseCaptioning.settings.bgOpacity <= 0.0) {
			style += 'text-shadow: 0px 0px 3px 2 #000000;';
		}

		this.bDelete = false;

		this.backer = $.CreatePanel('Panel', $<Panel>('#CaptionsBox')!, token, {
			class: 'closecaptions__dummy'
		});

		// create the text
		this.panel = $.CreatePanel('Label', this.backer, token, {
			class: 'closecaptions__text',
			style: style,
			// marked to process as html to
			// support bold & italicization tags
			html: true,
			text: caption.text
		});

		this.backer.style.width = `${CloseCaptioning.CAPTION_WIDTH}px`;

		// show the text
		this.panel.style.opacity = 1;
		this.height = this.panel.GetHeightForText(CloseCaptioning.CAPTION_WIDTH, this.panel.text);
		this.backer.style.height = `${this.height + CloseCaptioning.settings.margin}px`;

		$.RegisterEventHandler('PropertyTransitionEnd', this.panel, (s: string, prop: keyof Style) => {
			if (prop === 'opacity' && this.panel.IsTransparent()) {
				// when the text has fully faded out, animate the height to 0
				this.backer.style.height = '0px';
				CloseCaptioning.deleteToken(token);
				// start fading out the background box if this is the last token disappearing
				CloseCaptioning.updateVisibility();
				$.RegisterEventHandler('PropertyTransitionEnd', this.backer, (s: string, prop: keyof Style) => {
					if (prop === 'height') {
						this.panel.DeleteAsync(0);
					}
				});
			}
		});
	}

	fadeOut() {
		this.bDelete = true;
		this.panel.style.opacity = 0;
	}
}

class CloseCaptioning {
	static captions: Map<string, Array<CaptionEntry>> = new Map();
	static box = $<Panel>('#CaptionsBox')!;
	static CAPTION_WIDTH = 1102;

	static settings = {
		bgOpacity: 0.75,
		fontSize: 20,
		fontSizeOverride: 0,
		fontType: 0,
		textAlign: 0,
		boxWidth: 1102,
		margin: 6,
		xPadding: 20,
		fontSizePreset: 25
	};

	static getVars() {
		this.settings.fontSizeOverride = GameInterfaceAPI.GetSettingInt('cc_panorama_font_size');
		this.settings.bgOpacity = GameInterfaceAPI.GetSettingFloat('cc_panorama_bg_opacity');
		this.settings.margin = GameInterfaceAPI.GetSettingInt('cc_panorama_entry_margin');

		this.box.style.backgroundColor = `rgba(0,0,0,${this.settings.bgOpacity})`;

		const fontType = $.persistentStorage.getItem(CCSetting.FONT_TYPE);
		if (fontType === null) {
			$.persistentStorage.setItem(CCSetting.FONT_TYPE, this.settings.fontType);
		} else {
			this.settings.fontType = Number(fontType);
		}

		//add extra padding when using verdana
		if (fontType == 3) {
			this.settings.xPadding = 20;
		} else {
			this.settings.xPadding = 15;
		}
		this.box.style.padding = `10px ${this.settings.xPadding}px`;

		//a separate switch statment is done here to fix the presets not applying to the first caption on each caption reload.
		switch (fontType) {
			default:
			case 0:
				//lexend
				this.settings.fontSizePreset = 25;
				break;

			case 1:
				//univers
				this.settings.fontSizePreset = 36;
				break;

			case 2:
				//gordin
				this.settings.fontSizePreset = 23;
				break;

			case 3:
				//verdana
				this.settings.fontSizePreset = 21;
				break;

			case 4:
				//noto sans
				this.settings.fontSizePreset = 26;
				break;

			case 5:
				//stratum
				this.settings.fontSizePreset = 25;
				break;
		}
		
		if (!this.settings.fontSizeOverride) {
			this.settings.fontSize = this.settings.fontSizePreset
		} else {
			this.settings.fontSize = this.settings.fontSizeOverride
		}		

		const textAlign = $.persistentStorage.getItem(CCSetting.TEXT_ALIGN);
		if (textAlign === null) {
			$.persistentStorage.setItem(CCSetting.TEXT_ALIGN, this.settings.textAlign);
		} else {
			this.settings.textAlign = Number(textAlign);
		}
	}

	static deleteToken(token: string) {
		const captionList = this.captions.get(token);
		if (!captionList) return;
		captionList.shift();
		CloseCaptioning.updateVisibility();
	}

	static addCaption(token: string, caption: CaptionEntry) {
		let captionList = this.captions.get(token);

		if (!captionList) {
			this.captions.set(token, []);
			captionList = this.captions.get(token)!;
		}

		captionList.push(caption);

		// display the caption box
		this.showBox();
	}

	static {
		this.getVars();

		$.RegisterForUnhandledEvent('ReloadCCSettings', () => {
			this.wipeCaptions();
			this.getVars();
		});

		$.RegisterForUnhandledEvent('GameUIStateChanged', (old: GameUIState, newS: GameUIState) => {
			this.updateStyle();
		});

		$.RegisterEventHandler('EndCaption', $.GetContextPanel(), (token: string) => {
			const captionList = this.captions.get(token);
			if (!captionList) {
				return;
			}
			if (captionList.length === 0) {
				return;
			}
			for (const caption of captionList) {
				if (!caption.bDelete) {
					caption.fadeOut();
					break;
				}
			}
		});

		// when a caption is missing. must have cc_captiontrace
		$.RegisterEventHandler(
			'BadCaption',
			$.GetContextPanel(),
			(token: string, lifetime: number, emitTime: number) => {
				this.addCaption(
					token,
					new CaptionEntry(
						token,
						{
							bLowPriority: false,
							bSFX: false,
							flNoRepeat: 0,
							flDelay: 0,
							flLifetimeOverride: -1.0,
							text: `[MISSING] ${token}`,
							options: new Map<string, string>()
						},
						emitTime
					)
				);
			}
		);

		// display standard captions via token, usually from scenes
		$.RegisterEventHandler(
			'DisplayCaption',
			$.GetContextPanel(),
			(token: string, caption: Caption, lifetime: number, emitTime: number) => {
				this.addCaption(token, new CaptionEntry(token, caption, emitTime));
			}
		);

		// clear captions
		$.RegisterForUnhandledEvent('MapUnloaded', () => {
			this.wipeCaptions();
		});
		$.RegisterForUnhandledEvent('MapLoaded', () => {
			this.wipeCaptions();
			ClosedCaptionsAPI.SetCaptioningExpiryMethod(CloseCaptioningExpiryMethod.STACK);
		});

		this.updateStyle();
	}

	static updateStyle() {
		$.GetContextPanel().SetHasClass('MainMenu', GameInterfaceAPI.GetGameUIState() === GameUIState.MAINMENU);
	}

	// hide caption box when no more captions are being displayed
	static updateVisibility() {
		for (const [token, list] of this.captions) {
			if (list.length > 0) return;
		}
		this.hideBox();
	}

	static showBox() {
		this.box.style.opacity = 1;
	}

	static hideBox() {
		this.box.style.opacity = 0;
	}

	static wipeCaptions() {
		this.captions.clear();
		this.box.RemoveAndDeleteChildren();
		this.hideBox();
	}
}
