'use strict';

class PortalCrosshair {

    static primaryPortalReticle = $<Image>('#PrimaryPortalReticle')!;
    static secondaryPortalReticle = $<Image>('#SecondaryPortalReticle')!;

    static primaryLastUsedIndicator = $<Image>('#LastUsedPrimaryIndicator')!;
    static secondaryLastUsedIndicator = $<Image>('#LastUsedSecondaryIndicator')!;

    static readonly defaultPrimaryColor: string = '64 160 255'; // light blue
    static readonly defaultSecondaryColor: string = '255 160 32'; // orange

    static setPrimaryColor(color: string = this.defaultPrimaryColor) {
        this.primaryPortalReticle.style.washColor = color;
        this.primaryLastUsedIndicator.style.washColor = color;
    }

    static setSecondaryColor(color: string = this.defaultSecondaryColor) {
        this.secondaryPortalReticle.style.washColor = color;
        this.secondaryLastUsedIndicator.style.washColor = color;
    }

    static SetPortalColors() {
        const primaryColorCVar = GameInterfaceAPI.GetSettingColor('cl_portal_sp_primary_color');
        if (primaryColorCVar.length > 0) {
            this.setPrimaryColor(primaryColorCVar);
        } else {
            this.setPrimaryColor(this.defaultPrimaryColor);
        }
        const secondaryColorCVar = GameInterfaceAPI.GetSettingColor('cl_portal_sp_secondary_color');
        if (secondaryColorCVar.length > 0) {
            this.setSecondaryColor(secondaryColorCVar);
        } else {
            this.setSecondaryColor(this.defaultSecondaryColor);
        }
    }

    static SetReticleOrientation() {
        const swap = GameInterfaceAPI.GetSettingInt('hud_quickinfo_swap') > 0;

        this.primaryPortalReticle.SetHasClass('reticle__portal__alt', swap);
        this.primaryPortalReticle.SetHasClass('reticle__portal', !swap);
        this.primaryLastUsedIndicator.SetHasClass('reticle__lastused_alt', swap);
        this.primaryLastUsedIndicator.SetHasClass('reticle__lastused', !swap);

        this.secondaryPortalReticle.SetHasClass('reticle__portal__alt', !swap);
        this.secondaryPortalReticle.SetHasClass('reticle__portal', swap);
        this.secondaryLastUsedIndicator.SetHasClass('reticle__lastused_alt', !swap);
        this.secondaryLastUsedIndicator.SetHasClass('reticle__lastused', swap);

        //$.Msg(JSON.stringify(WeaponsAPI.GetActiveWeaponInfo()));
    }

    static {
        this.SetPortalColors();
        this.SetReticleOrientation();

        $.RegisterForUnhandledEvent('ReloadPortalSettings', () => {
            this.SetPortalColors();
            this.SetReticleOrientation();
		});
    }

}
