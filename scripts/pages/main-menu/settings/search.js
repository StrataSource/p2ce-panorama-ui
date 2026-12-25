'use strict';

const MAX_MATCHES = 16;
const SEARCH_WORDS = /[\p{L}\p{M}\p{N}_]+/gu;

class SettingsSearch {
	static panels = {
		/** @type {Panel} @static */
		content: $('#SettingsContent'),
		/** @type {TextEntry} @static */
		searchTextEntry: $('#SettingsSearchTextEntry'),
		/** @type {Button} @static */
		clearButton: $('#SettingsSearchClear'),
		/** @type {Panel} @static */
		results: null,
		/** @type {Panel} @static */
		emptyContainer: null
	};

	/** @type {string[]} @static */
	static strings = [];

	static matches = [];

	static {
		this.panels.searchTextEntry.SetPanelEvent('ontextentrychange', this.onTextEntryChanged.bind(this));
	}

	static onTextEntryChanged() {
		// Check textentry is not empty
		if (!/.*\S.*/.test(this.panels.searchTextEntry.text)) {
			MainMenuSettings.navigateToTab(MainMenuSettings.prevTab);

			this.panels.clearButton.AddClass('search__clearbutton--hidden');

			return;
		}

		// Show the clear button
		this.panels.clearButton.RemoveClass('search__clearbutton--hidden');

		// Switch to search tab
		MainMenuSettings.navigateToTab('SearchSettings');

		this.panels.results ??= this.panels.content.FindChildTraverse('SearchResultsContainer');
		this.panels.emptyContainer ??= this.panels.content.FindChildTraverse('SettingsEmptyContainer');

		// Clear existing results
		this.panels.results.RemoveAndDeleteChildren();

		// Split into individual words
		this.strings = this.panels.searchTextEntry.text.match(SEARCH_WORDS) ?? [];

		// Don't bother show anything if we only have one char words, can spawn hundreds of panels.
		if (!this.strings.some((str) => str.length > 1)) {
			$.CreatePanel('Label', this.panels.results, '', {
				class: 'settings-search__empty-header',
				text: $.Localize('#Settings_General_Search_OneCharHeader')
			});
			$.CreatePanel('Label', this.panels.results, '', {
				class: 'settings-search__empty-para',
				text: $.Localize('#Settings_General_Search_OneCharDesc')
			});
			return;
		}

		// Initialise matches array
		this.matches = [];

		// Search through each page
		for (const child of this.panels.content.Children()) {
			const tabName = $.Localize(child.GetAttributeString('searchtitle', '[PH] Section Title'));
			this.traverseChildren(child.id, child, tabName, null, null);
		}

		// Populate results panel with matches
		if (this.matches.length > 0) {
			for (let i = 0; i < this.matches.length; ++i) {
				const p = this.createSearchResultPanel(this.matches[i]);
				if (p && i + 1 < this.matches.length) {
					p.style.marginBottom = '5px';
				}
			}
		} else {
			$.CreatePanel('Label', this.panels.results, '', {
				class: 'settings-search__empty-header',
				text: $.Localize('#Settings_General_Search_EmptyHeader')
			});
			$.CreatePanel('Label', this.panels.results, '', {
				class: 'settings-search__empty-para',
				text: $.Localize('#Settings_General_Search_EmptyNoResults')
			});
		}
	}

	static traverseChildren(tabID, panel, tabName, groupName, groupTags) {
		// At some point in traversal we should hit the settings-group panels. Once we do, for a class traverse to
		// dig out the title panel. Class traverse is probably quite slow but this doesn't get run as often as
		// everything else.
		if (panel.HasClass('settings-group')) {
			const titlePanel = panel.FindChildrenWithClassTraverse('settings-group__title')[0];

			if (titlePanel) {
				groupName = $.Localize(titlePanel.text);
				groupTags = titlePanel.GetAttributeString('tags', '')?.split(',');
			}
		}

		for (const child of panel?.Children() ?? []) {
			if (this.shouldSearchPanelText(child)) this.searchSettingText(tabID, child, tabName, groupName, groupTags);
			this.traverseChildren(tabID, child, tabName, groupName, groupTags);
		}
	}

	static searchSettingText(tabID, textPanel, tabName, groupName, groupTags) {
		// ChaosSettings* panels have embed structure that the traversal searches inside of to dig out a
		// .text property match. So, navigate back up to find the actual setting panel.
		const parent = textPanel.GetParent();
		const panel =
			MainMenuSettings.isSettingsPanel(parent) || parent.paneltype === 'ConVarEnabler'
				? parent
				: parent.GetParent();

		const tags = panel.GetAttributeString('tags', '')?.split(',');

		let allMatched = true;

		const matches = {};

		for (const inputString of this.strings) {
			if (!inputString) {
				allMatched = false;
				break;
			}

			let matched = false;
			const inputStringMatches = [];

			if (this.findMatch(inputStringMatches, inputString, $.Localize(textPanel.text), MatchType.SETTING_TEXT))
				matched = true;
			if (this.findMatch(inputStringMatches, inputString, groupName, MatchType.GROUP_TEXT)) matched = true;
			if (tags)
				for (let i = 0; i < tags.length; i++)
					if (this.findMatch(inputStringMatches, inputString, tags[i], MatchType.SETTING_TAG, i))
						matched = true;
			if (groupTags)
				for (let i = 0; i < groupTags.length; i++)
					if (this.findMatch(inputStringMatches, inputString, groupTags[i], MatchType.GROUP_TAG, i))
						matched = true;

			if (!matched) allMatched = false;

			matches[inputString] = inputStringMatches;
		}

		if (!allMatched) return;

		const text = textPanel.HasClass('settings-group__title') ? '' : $.Localize(textPanel.text);

		this.matches.push({
			panel: panel,
			text: text,
			tags: tags,
			tabName: tabName,
			groupName: groupName,
			tabID: tabID,
			groupTags: groupTags,
			matches: matches
		});
	}

	static findMatch(inputStringMatches, inputString, testString, type, tagIndex) {
		if (!testString) return false;

		// Use the same word boundaries as the query so "Sync" can match "V-Sync".
		const words = testString.toLowerCase().match(SEARCH_WORDS);
		const prefix = inputString.toLowerCase();

		if (!words?.some((word) => word.startsWith(prefix))) return false;

		inputStringMatches.push({
			type: type,
			testString: testString,
			tagIndex: tagIndex
		});

		return true;
	}

	// Only check text on panels that have a text property, ignore dropdowns, headers, keybinder keys, radiobutton text
	static shouldSearchPanelText(panel) {
		return (
			Object.prototype.hasOwnProperty.call(panel, 'text') &&
			panel.paneltype !== 'TextEntry' &&
			panel.GetParent().paneltype !== 'Button' &&
			!panel.HasClass('DropDownChild') &&
			!panel.HasClass('settings-keybinder__key') &&
			!panel.HasClass('settings-group__header') &&
			!panel.HasClass('settings-group__subtitle') &&
			!panel.HasClass('settings-page__title') &&
			panel.GetParent().paneltype !== 'RadioButton'
		);
	}

	/**
	 * Create a panel for a search result
	 * @param {MatchingPanel} matches
	 */
	static createSearchResultPanel(matches) {
		if (this.panels.results.Children().length >= MAX_MATCHES) {
			if (this.panels.results.Children().length === MAX_MATCHES) {
				const left = this.matches.length - MAX_MATCHES;
				const p = $.CreatePanel('Label', this.panels.results, '', {
					class: 'settings-search__empty-para'
				});
				if (left === 1) p.SetLocalizationString('#Settings_General_Search_VeryFull');
				// Needed for Cyrillic languages. Russian has two definitions of the word "plural"; one is for
				// exactly two matches (Search_VeryFull_Plural), another is for more than two matches (Search_VeryFull_Plural2).
				// So this "duplicate" string exists and is used in place.
				else if (left >= 5) p.SetLocalizationString('#Settings_General_Search_VeryFull_Plural2');
				else p.SetLocalizationString('#Settings_General_Search_VeryFull_Plural');
				p.SetDialogVariable('count', left);
			}
			return;
		}

		const searchResult = $.CreatePanel('Panel', this.panels.results, '');

		// If the text property is set, we're targeting an individual setting. Otherwise, a group.
		const isGroupPanel = !matches.text;

		if (!searchResult.LoadLayoutSnippet(isGroupPanel ? 'GroupSearchResult' : 'FullSearchResult')) return;

		let groupName = matches.groupName;
		let name = matches.text;
		const tags = [];
		const groupTags = [];

		for (const [inputString, m] of Object.entries(matches.matches ?? {}))
			for (const match of m) {
				if (match.type === MatchType.GROUP_TEXT)
					groupName = groupName.replace(
						new RegExp(`(${inputString})`, 'ig'),
						'<font class="settings-search-result__text--match">$1</font>'
					);

				if (match.type === MatchType.SETTING_TEXT)
					name = name.replace(
						new RegExp(`(${inputString})`, 'ig'),
						'<font class="settings-search-result__text--match">$1</font>'
					);

				if (match.type === MatchType.SETTING_TAG) {
					tags.push(
						matches.tags[match.tagIndex]?.replace(
							new RegExp(`(${inputString})`, 'ig'),
							'<font class="settings-search-result__tags--match">$1</font>'
						)
					);
				}

				if (match.type === MatchType.GROUP_TAG)
					groupTags.push(
						matches.groupTags[match.tagIndex]?.replace(
							new RegExp(`(${inputString})`, 'ig'),
							'<font class="settings-search-result__tags--match">$1</font>'
						)
					);
			}

		searchResult.SetDialogVariable('tab_name', matches.tabName);
		searchResult.FindChild('Group').text = groupName;
		if (!isGroupPanel) searchResult.FindChild('Text').text = name;

		const tagList = searchResult.FindChild('Tags');

		if (tags.length > 0 || groupTags.length > 0)
			tagList.text =
				$.Localize('#Settings_General_Search_MatchedEnglishTag') +
				[...new Set([...groupTags, ...tags])].join(', ');
		else tagList.AddClass('settings-search-result__tags--hidden');

		const showInfoFunc = () => {
			const panel = matches.panel;
			const message = panel.GetAttributeString('infomessage', '');
			// Default to true if not set
			const hasDocs = !(panel.GetAttributeString('hasdocspage', '') === 'false');
			MainMenuSettings.showInfo(
				// If a panel has a specific title use that, if not use the panel's name. Child ID names vary between panel types, blame Valve
				panel.GetAttributeString('infotitle', '') ||
					panel.FindChildTraverse('Title')?.text ||
					panel.FindChildTraverse('title')?.text,
				message,
				panel.convar ?? panel.bind,
				hasDocs,
				panel.paneltype
			);
		};
		searchResult.SetPanelEvent('onmouseover', () => {
			showInfoFunc();
		});
		searchResult.SetPanelEvent('onfocus', () => {
			showInfoFunc();
		});

		searchResult.SetPanelEvent('onactivate', () => {
			this.clearSearch();
			$.DispatchEvent('SettingsNavigateToPanel', matches.tabID, matches.panel);
		});

		return searchResult;
	}

	static clearSearch() {
		this.panels.searchTextEntry.text = '';
	}
}

const MatchType = {
	SETTING_TEXT: 0,
	SETTING_TAG: 1,
	GROUP_TEXT: 2,
	GROUP_TAG: 3
};
