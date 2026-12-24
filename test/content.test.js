const {expect} = require('expect');
const {loadAddon, tick, runTimeouts} = require('./harness');

// Markup of the YouTube player as seen in the saved pages under martin/ and in scripts/live_check.py runs.
function player({ad = false, skipButton = null, progressBar = null, playing = true, extra = ''} = {}) {
    return `
    <div id="movie_player" class="html5-video-player ytp-transparent ${ad ? 'ad-showing ad-interrupting' : ''} ${playing ? 'playing-mode' : 'paused-mode'}">
        <div class="html5-video-container">
            <video class="video-stream html5-main-video" data-playing="${playing}"></video>
        </div>
        <div class="video-ads ytp-ad-module">
            ${progressBar !== null ? `<div class="ytp-ad-persistent-progress-bar-container" style="display: ${progressBar}"></div>` : ''}
            ${skipButton ? `<div class="ytp-ad-skip-button-slot"><button class="${skipButton}">Skip</button></div>` : ''}
            ${extra}
        </div>
    </div>`;
}

function video(window) {
    const v = window.document.querySelector('video');
    v.paused = v.dataset.playing !== 'true';
    v.currentTime = 1;  // a playing video is never at 0: the add-on reads 0 as "a new ad started"
    return v;
}

function setAd(window, ad) {
    window.document.getElementById('movie_player').classList.toggle('ad-showing', ad);
    window.document.getElementById('movie_player').classList.toggle('ad-interrupting', ad);
}

describe('no ad', function () {
    it('leaves the video untouched and remembers the user playback rate', async function () {
        const window = loadAddon({html: player()});
        const v = video(window);
        v.playbackRate = 1.5;
        await tick(window, 3);
        expect(v.muted).toBe(false);
        expect(v.hidden).toBe(false);
        expect(v.playbackRate).toBe(1.5);
        expect(window.messages).toEqual([]);
        expect(window.intervals.length).toBe(1);
    });

    it('fills the storage with the default options on first read', async function () {
        const window = loadAddon({html: player()});
        await tick(window);
        expect(window.storage.data.hideWanted).toBe(true);
    });
});

describe('ad-showing', function () {
    it('mutes, hides and accelerates the ad once, and counts it', async function () {
        const window = loadAddon({html: player({ad: true})});
        const v = video(window);
        await tick(window, 3);
        expect(v.muted).toBe(true);
        expect(v.hidden).toBe(true);
        expect(v.playbackRate).toBe(5);
        expect(window.messages).toEqual([{adsSkipped: true}]);
    });

    it('respects the options', async function () {
        const window = loadAddon({html: player({ad: true}), storage: {muteWanted: false, hideWanted: false, adPlaybackRate: 1}});
        const v = video(window);
        await tick(window, 2);
        expect(v.muted).toBe(false);
        expect(v.hidden).toBe(false);
        expect(v.playbackRate).toBe(1);
        expect(window.messages.length).toBe(1);
    });

    it('does nothing while the ad is paused', async function () {
        const window = loadAddon({html: player({ad: true, playing: false})});
        const v = video(window);
        await tick(window, 2);
        expect(v.muted).toBe(false);
        expect(window.messages).toEqual([]);
    });

    it('jumps to the end after 2 seconds when boost is wanted', async function () {
        const window = loadAddon({html: player({ad: true}), storage: {boostWanted: true}});
        const v = video(window);
        v.duration = 30;
        await tick(window);
        expect(window.timeouts.length).toBe(1);
        expect(window.timeouts[0].ms).toBe(2000);
        runTimeouts(window);
        expect(v.currentTime).toBe(30);
        expect(v.muted).toBe(false);
        expect(v.hidden).toBe(false);
        expect(v.playbackRate).toBe(1);
    });

    it('restores the user settings when the ad ends', async function () {
        const window = loadAddon({html: player()});
        const v = video(window);
        v.playbackRate = 2;
        await tick(window);
        setAd(window, true);
        await tick(window, 2);
        expect(v.playbackRate).toBe(5);
        expect(v.hidden).toBe(true);
        setAd(window, false);
        await tick(window);
        expect(v.playbackRate).toBe(2);
        expect(v.muted).toBe(false);
        expect(v.hidden).toBe(false);
    });

    it('restores a playback rate of 1 on music.youtube.com', async function () {
        const window = loadAddon({html: player({ad: true}), url: 'https://music.youtube.com/watch?v=abc'});
        const v = video(window);
        await tick(window);
        setAd(window, false);
        await tick(window);
        expect(v.playbackRate).toBe(1);
    });
});

describe('persistent progress bar', function () {
    it('counts as an ad when visible', async function () {
        const window = loadAddon({html: player({progressBar: ''})});
        const v = video(window);
        await tick(window);
        expect(v.muted).toBe(true);
    });

    it('does not count as an ad when hidden', async function () {
        const window = loadAddon({html: player({progressBar: 'none'})});
        const v = video(window);
        await tick(window);
        expect(v.muted).toBe(false);
    });
});

describe('skip button', function () {
    for (const cls of ['ytp-skip-ad-button', 'ytp-ad-skip-button-modern ytp-button', 'ytp-ad-skip-button ytp-button']) {
        it(`jumps to the end of the ad when ${cls} shows up (default behavior)`, async function () {
            const window = loadAddon({html: player({ad: true, skipButton: cls})});
            const v = video(window);
            v.duration = 15;
            await tick(window);
            expect(v.currentTime).toBe(15);
            expect(v.muted).toBe(false);
        });
    }

    it('clicks the button when the skip behavior is "click"', async function () {
        const window = loadAddon({html: player({ad: true, skipButton: 'ytp-skip-ad-button'}), storage: {skipBehavior: 1}});
        const v = video(window);
        const events = [];
        window.document.querySelector('.ytp-skip-ad-button').addEventListener('click', e => events.push(e.type));
        await tick(window, 3);
        expect(events).toEqual(['click']);
        expect(v.currentTime).toBe(1);
    });

    it('does nothing when the skip behavior is "do nothing"', async function () {
        const window = loadAddon({html: player({ad: true, skipButton: 'ytp-skip-ad-button'}), storage: {skipBehavior: 0}});
        const v = video(window);
        v.duration = 15;
        const events = [];
        window.document.querySelector('.ytp-skip-ad-button').addEventListener('click', e => events.push(e.type));
        await tick(window, 2);
        expect(events).toEqual([]);
        expect(v.currentTime).toBe(1);
    });

    it('waits for a button that is still at display: none (www.youtube.com)', async function () {
        const window = loadAddon({html: player({ad: true, skipButton: 'ytp-skip-ad-button'})});
        const v = video(window);
        v.duration = 15;
        const button = window.document.querySelector('.ytp-skip-ad-button');
        button.style.display = 'none';
        await tick(window, 3);
        expect(v.currentTime).toBe(1);
        button.style.display = '';
        await tick(window);
        expect(v.currentTime).toBe(15);
    });

    it('hides the end-of-ad action slot while hiding ads', async function () {
        const window = loadAddon({html: player({ad: true, extra: '<div class="ytp-ad-action-interstitial-slot">Download</div>'})});
        await tick(window);
        expect(window.document.querySelector('.ytp-ad-action-interstitial-slot').hidden).toBe(true);
    });
});

describe('skip button on music.youtube.com', function () {
    // Markup seen in scripts/live_check.py runs: the button is there from the start of the ad, with no style of
    // its own; the slot around it goes from `display: none` to `display: block` once the ad can be skipped.
    const musicSkip = `
    <div class="ytp-ad-player-overlay-skip-or-preview">
        <div class="ytp-ad-skip-ad-slot">
            <div class="ytp-ad-preview-slot">You can skip to video in 5</div>
            <div class="ytp-ad-skip-button-slot" style="display: none;">
                <span class="ytp-ad-skip-button-container ytp-ad-skip-button-container-detached">
                    <button class="ytp-ad-skip-button-modern ytp-button ytp-ad-skip-button-icon-delhi">Skip</button>
                </span>
            </div>
        </div>
    </div>`;
    const url = 'https://music.youtube.com/watch?v=abc';

    function load(storage) {
        const window = loadAddon({html: player({ad: true, extra: musicSkip}), url, storage});
        const v = video(window);
        v.duration = 30;
        const clicks = [];
        window.document.querySelector('.ytp-ad-skip-button-modern').addEventListener('click', () => clicks.push(v.currentTime));
        return {window, v, clicks, slot: window.document.querySelector('.ytp-ad-skip-button-slot')};
    }

    it('clicks the button only once its slot is shown', async function () {
        const {window, v, clicks, slot} = load({skipBehavior: 1, adPlaybackRate: 1, muteWanted: false, hideWanted: false});
        await tick(window, 5);
        expect(clicks).toEqual([]);
        v.currentTime = 5;
        slot.style.display = 'block';
        await tick(window, 3);
        expect(clicks).toEqual([5]);
        expect(v.currentTime).toBe(5);
    });

    it('jumps to the end of the ad when the click did not end it (issue #2)', async function () {
        const {window, v, clicks, slot} = load({skipBehavior: 1, adPlaybackRate: 1, muteWanted: false, hideWanted: false});
        slot.style.display = 'block';
        await tick(window, 2);
        window.clock += 600;
        await tick(window);
        expect(v.currentTime).toBe(1);  // the click gets a second to work
        window.clock += 600;
        await tick(window, 3);
        expect(v.currentTime).toBe(30);
        expect(clicks.length).toBe(1);
        // Once: an ad that survives the jump too is left alone
        v.currentTime = 2;
        window.clock += 5000;
        await tick(window, 3);
        expect(v.currentTime).toBe(2);
    });

    it('does not jump when the click ended the ad', async function () {
        const {window, v, slot} = load({skipBehavior: 1});
        slot.style.display = 'block';
        await tick(window);
        setAd(window, false);  // the player took the click: the content starts
        slot.style.display = 'none';
        v.duration = 200;
        window.clock += 5000;
        await tick(window, 3);
        expect(v.currentTime).toBe(1);
    });

    it('clicks again when the button comes back for the next ad', async function () {
        const {window, clicks, slot} = load({skipBehavior: 1});
        slot.style.display = 'block';
        await tick(window, 2);
        slot.style.display = 'none';
        await tick(window, 2);
        slot.style.display = 'block';
        await tick(window, 2);
        expect(clicks.length).toBe(2);
    });

    it('jumps to the end only once the slot is shown (default behavior)', async function () {
        const {window, v, slot} = load();
        await tick(window, 5);
        expect(v.currentTime).toBe(1);
        expect(v.playbackRate).toBe(5);
        slot.style.display = 'block';
        await tick(window);
        expect(v.currentTime).toBe(30);
        expect(v.playbackRate).toBe(1);
    });

    it('acts on the button even when the whole player is out of view', async function () {
        const {window, clicks, slot} = load({skipBehavior: 1});
        const wrapper = window.document.createElement('div');
        wrapper.style.display = 'none';
        window.document.body.appendChild(wrapper);
        wrapper.appendChild(window.document.getElementById('movie_player'));
        slot.style.display = 'block';
        await tick(window, 2);
        expect(clicks.length).toBe(1);
    });
});

describe('ad pods and buffering', function () {
    it('counts an ad once while it buffers at time 0', async function () {
        const window = loadAddon({html: player({ad: true})});
        const v = video(window);
        v.currentTime = 0;
        await tick(window, 4);
        expect(window.messages.length).toBe(1);
        v.currentTime = 2;
        await tick(window, 2);
        expect(window.messages.length).toBe(1);
    });

    it('counts a second ad of the same pod when the time goes back to 0', async function () {
        const window = loadAddon({html: player({ad: true})});
        const v = video(window);
        v.currentTime = 3;
        await tick(window, 2);
        expect(window.messages.length).toBe(1);
        v.currentTime = 0;  // next ad of the pod
        await tick(window, 3);
        expect(window.messages.length).toBe(2);
        expect(v.playbackRate).toBe(5);
    });
});

describe('after the ad', function () {
    it('puts the user settings back if the player changes them again within a few seconds (issue #20)', async function () {
        const window = loadAddon({html: player({ad: true})});
        const v = video(window);
        await tick(window);
        setAd(window, false);
        await tick(window);
        expect(v.muted).toBe(false);
        // The player re-applies the muted state it captured during the ad
        v.muted = true;
        v.playbackRate = 5;
        window.clock += 1000;
        await tick(window);
        expect(v.muted).toBe(false);
        expect(v.playbackRate).toBe(1);
        // Later on, a mute is the user's own choice and is kept
        window.clock += 5000;
        await tick(window);
        v.muted = true;
        await tick(window, 2);
        expect(v.muted).toBe(true);
    });

    it('keeps the video muted after the ad when the user had muted it', async function () {
        const window = loadAddon({html: player()});
        const v = video(window);
        v.muted = true;
        await tick(window);
        setAd(window, true);
        await tick(window);
        setAd(window, false);
        await tick(window);
        expect(v.muted).toBe(true);
        expect(v.hidden).toBe(false);
    });
});

describe('shorts (issue #21)', function () {
    const shorts = `
    <ytd-reel-video-renderer>
        <div id="sticker-layer"><div class="some-sticker">sticker</div></div>
        <div class="player-wrapper">${player()}</div>
        <div id="experiment-overlay">
            <yt-overlay-product-sticker><yt-overlay-sticker><a href="https://www.awin1.com/">View product</a></yt-overlay-sticker></yt-overlay-product-sticker>
        </div>
    </ytd-reel-video-renderer>`;

    it('hides the product stickers drawn over the video', async function () {
        const window = loadAddon({html: shorts, url: 'https://www.youtube.com/shorts/XuNcquNT9TM'});
        await tick(window);
        expect(window.document.querySelector('yt-overlay-product-sticker').hidden).toBe(true);
        expect(window.document.querySelector('.some-sticker').hidden).toBe(true);
        expect(video(window).hidden).toBe(false);
    });

    it('leaves them alone when hiding ads is off', async function () {
        const window = loadAddon({html: shorts, url: 'https://www.youtube.com/shorts/XuNcquNT9TM', storage: {hideWanted: false}});
        await tick(window);
        expect(window.document.querySelector('yt-overlay-product-sticker').hidden).toBe(false);
    });
});
