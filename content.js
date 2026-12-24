// utils.js is already imported as a content script.
// Debug: ctrl+shift+i on a youtube.com tab, click on the extension's tab.

const strToHash = (str, seed = 0) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) {
        ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);

    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

window.mobileCheck = function () {
    let check = false;
    (function (a) {
        if (/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino/i.test(a) || /1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0, 4)))
            check = true;
    })(navigator.userAgent || navigator.vendor || window.opera);
    return check;
};

function getSkipButtonByName(classNames) {
    return document.getElementsByClassName(classNames)[0];
}

function getSkipButtons() {
    return [
        getSkipButtonByName("ytp-skip-ad-button"),
        getSkipButtonByName("ytp-ad-skip-button-modern"),
        getSkipButtonByName("ytp-ad-skip-button-modern ytp-button"),
        getSkipButtonByName("ytp-ad-skip-button ytp-button"),
        getSkipButtonByName("ytp-ad-skip-button-container"),
    ]
}

// The skip button is in the page before the ad can be skipped: until then, either the button itself
// (www.youtube.com) or one of the elements around it (its slot on music.youtube.com) is at `display: none`.
// Only what is inside the player is looked at, so that a player that is itself out of view still counts.
function isShown(element) {
    for (let e = element; e && !e.classList.contains("html5-video-player"); e = e.parentElement) {
        if (getComputedStyle(e).display === "none") {
            return false;
        }
    }
    return true;
}

function isAdPersistentBar(element) {
    if (window.mobileCheck()) {
        return false;
    }
    let progress_bars = element.getElementsByClassName('ytp-ad-persistent-progress-bar-container');
    if (progress_bars.length === 0) {
        return false;
    }
    for (const progress_bar of progress_bars) {
        logOnce('AdPersistentBar: ' + progress_bar.outerHTML);
        if (progress_bar.style.display === 'none') {
            return false;
        }
    }
    return true
}

function adExist(element) {
    return element.classList.contains('ad-showing') || isAdPersistentBar(element);
}

const readLocalStorage = async (key) => {
    return new Promise((resolve, reject) => {
        local.get([key], function (result) {
            let value = result[key];
            if (value === undefined) {
                value = defaultOptions[key];
                local.set({[key]: value});
            }
            resolve(value);
        });
    });
};


let hashes = [];

function logOnce(x) {
    let hash = strToHash(x);
    if (!hashes.includes(hash)) {
        hashes.push(hash);
        console.log("YtAd - " + x);
    }
}

let userPlaybackRate = 1;
let userMuted = false;
// For how long the user settings keep being re-applied once an ad ended, in case the player puts its own
// (muted, playback rate) state back on the video when the content starts, as reported on m.youtube.com (issue #20).
const RESTORE_WINDOW_MS = 3000;

// How long a click on the skip button is given to end the ad, before jumping to the end of the ad instead.
// YouTube ignores the clicks that do not come from the user on most machines (issue #2).
const CLICK_GRACE_MS = 1000;

function restoreDefaults(video) {
    video.muted = userMuted;
    video.hidden = false;
    if (document.URL.includes("music.youtube.com")) {
        video.playbackRate = 1;
    } else {
        // Only set the user playback rate for www.youtube.com or m.youtube.com, not music.youtube.com
        video.playbackRate = userPlaybackRate;
    }
}

function skipVideo(video) {
    if (video && video.detected) {
        video.detected = false;
        video.currentTime = video.duration;
        video.restoreUntil = Date.now() + RESTORE_WINDOW_MS;
        restoreDefaults(video);
        console.log("YtAd detected, skipping to the end.");
    }
}

// Shopping / product stickers in Shorts: affiliate links drawn over the video, with no way to close them (issue #21).
function hideProductStickers() {
    for (const sticker of document.querySelectorAll('yt-overlay-product-sticker, #sticker-layer > *')) {
        if (!sticker.hidden) {
            sticker.hidden = true;
            logOnce('Hiding product sticker: ' + sticker.tagName.toLowerCase());
        }
    }
}

async function checkForAds() {
    /*
        Check if the video is an ad and skip it.
        An ad is said to be present if one of the following conditions is met:
        - The video has the ad-showing class.
        - The video has the ytp-ad-persistent-progress-bar-container element visible (this is the thin yellow bar
        that stays visible at the bottom of the video even when the cursor is not hovering over the video).
        If an ad element is present, mute the video and set the playback rate to 5x, send adsSkipped message,
        click ad button.
        If the ad element is not present, restore the video settings (mute, hidden, playback rate) if they were changed.
     */
    let hideWanted = await readLocalStorage("hideWanted");
    let movie_players = document.getElementsByClassName("html5-video-player");
    for (const player of movie_players) {
        logOnce('Video class: ' + player.className);
        let _adExist = adExist(player);
        let videos = player.getElementsByClassName("video-stream html5-main-video");
        for (const video of videos) {
            if (!video) continue;
            if (_adExist) {
                if (!video.paused && !video.detected) {
                    video.detected = true;
                    browser.runtime.sendMessage({adsSkipped: true});

                    let muteWanted = await readLocalStorage("muteWanted");
                    if (muteWanted) {
                        video.muted = true;
                        console.log("YtAd detected, muting audio");
                    }

                    if (hideWanted) {
                        video.hidden = true;
                        console.log("YtAd detected, hiding video");
                    }

                    let playbackRate = await readLocalStorage("adPlaybackRate");
                    if (playbackRate > 1) {
                        video.playbackRate = playbackRate;
                        console.log("YtAd detected, accelerating video " + video.playbackRate + "x");
                    }

                    let boostWanted = await readLocalStorage("boostWanted");
                    if (boostWanted) {
                        setTimeout(skipVideo, 2000, video);
                    }
                } else if (video.currentTime === 0 && video.detected && video.lastAdTime > 0) {
                    // The time went back to 0 after having advanced: a new ad of the same pod started.
                    // (A time still at 0 right after the detection just means the ad is buffering.)
                    video.detected = false;
                }
                video.lastAdTime = video.currentTime;

                let skipBehavior = await readLocalStorage("skipBehavior");
                let skipButtons = getSkipButtons();
                for (const skipButton of skipButtons) {
                    if (!skipButton) continue;
                    if (!isShown(skipButton)) {
                        // Not skippable (yet, or anymore): act again the next time the button shows up.
                        skipButton.clicked = false;
                        skipButton.jumped = false;
                        continue;
                    }
                    if (!skipButton.clicked) {
                        skipButton.clicked = true;
                        skipButton.clickedAt = Date.now();
                        if (skipBehavior === 1) {
                            ["mousedown", "mouseup", "click"].forEach(eventType => {
                                skipButton.dispatchEvent(new MouseEvent(eventType, {bubbles: true, cancelable: true}));
                            });
                            console.log("YtAd detected, clicking skip button (" + skipButton.className + ")");
                        } else if (skipBehavior === 2) {
                            skipVideo(video);
                        } else if (skipBehavior === 0) {
                            console.log("YtAd detected, skip button detected but the skip behavior is set to 'do nothing'");
                        } else {
                            console.error("YtAd detected, invalid skip behavior: " + skipBehavior);
                        }
                    } else if (skipBehavior === 1 && !skipButton.jumped && Date.now() - skipButton.clickedAt >= CLICK_GRACE_MS) {
                        // The button was clicked a while ago and the ad is still there: the click was ignored.
                        skipButton.jumped = true;
                        if (video.detected) {
                            console.log("YtAd detected, the click on the skip button had no effect");
                            skipVideo(video);
                        }
                    }
                }
            } else {
                video.hidden = false;
                if (video.detected) {
                    video.detected = false;
                    video.restoreUntil = Date.now() + RESTORE_WINDOW_MS;
                    restoreDefaults(video);
                    console.log("YtAd ended, restoring default. Muted: " + userMuted + ", Playback rate: " + userPlaybackRate + "x");
                } else if (video.restoreUntil > Date.now()) {
                    if (video.muted !== userMuted || video.playbackRate !== userPlaybackRate) {
                        restoreDefaults(video);
                        console.log("YtAd ended, restoring default again. Muted: " + userMuted + ", Playback rate: " + userPlaybackRate + "x");
                    }
                } else {
                    // Remember what the user chose, to put it back after the next ad.
                    userPlaybackRate = video.playbackRate;
                    userMuted = video.muted;
                }
            }
        }

        if (hideWanted) {
            let endAds = document.getElementsByClassName('ytp-ad-action-interstitial-slot')
            for (const endAd of endAds) {
                endAd.hidden = true
            }
        }
    }

    if (hideWanted) {
        hideProductStickers();
    }
}

setInterval(checkForAds, 200);
