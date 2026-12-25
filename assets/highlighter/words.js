/*! Highlight.js language vocabulary, revision 12c8113.
 * https://github.com/highlightjs/highlight.js/tree/12c8113/src/languages
 *
 * BSD 3-Clause License
 *
 * Copyright (c) 2006, Ivan Sagalaev.
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * * Redistributions of source code must retain the above copyright notice, this
 *   list of conditions and the following disclaimer.
 *
 * * Redistributions in binary form must reproduce the above copyright notice,
 *   this list of conditions and the following disclaimer in the documentation
 *   and/or other materials provided with the distribution.
 *
 * * Neither the name of the copyright holder nor the names of its
 *   contributors may be used to endorse or promote products derived from
 *   this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

const words = text => new Set(text.trim().split(/\s+/));

export const tclCommands = words(`
after append apply array auto_execok auto_import auto_load auto_mkindex auto_mkindex_old auto_qualify
auto_reset bgerror binary break callback catch cd chan classvariable clock close concat const continue
coroinject coroprobe coroutine dde dict encoding eof error eval exec exit expr fblocked fconfigure fcopy
file fileevent filename flush for foreach foreachLine format fpclassify gets glob global history http if
incr info interp join lappend lassign ledit lindex link linsert list llength lmap load lpop lrange
lremove lrepeat lreplace lreverse lsearch lseq lset lsort mathfunc mathop memory msgcat my myclass
mymethod namespace next nextto oo::abstract oo::class oo::configurable oo::copy oo::define oo::objdefine
oo::object oo::singleton open package parray pid pkg::create pkg_mkIndex platform platform::shell proc
puts pwd read readFile refchan regexp registry regsub rename return safe scan seek self set socket source
split string subst switch tailcall tcl::prefix tcl::process tcl_endOfWord tcl_findLibrary
tcl_startOfNextWord tcl_startOfPreviousWord tcl_wordBreakAfter tcl_wordBreakBefore tcltest tclvars tell
throw time timerate tm trace try unknown unload unset update uplevel upvar variable vwait while writeFile
yield yieldto zipfs zlib
`);

export const jsKeywords = words(`
as async await break case catch class const continue debugger default delete do else export extends
finally for from function if import in instanceof let new of return static switch throw try typeof using
var void while with yield
`);

export const jsLiterals = words(`
Infinity NaN false null true undefined
`);

export const jsTypes = words(`
Array ArrayBuffer AsyncFunction Atomics BigInt BigInt64Array BigUint64Array Boolean DataView Date Error
EvalError Float32Array Float64Array Function Generator GeneratorFunction Int16Array Int32Array Int8Array
InternalError Intl JSON Map Math Number Object Promise Proxy RangeError ReferenceError Reflect RegExp Set
SharedArrayBuffer String Symbol SyntaxError TypeError URIError Uint16Array Uint32Array Uint8Array
Uint8ClampedArray WeakMap WeakSet WebAssembly
`);

export const jsGlobals = words(`
clearInterval clearTimeout decodeURI decodeURIComponent encodeURI encodeURIComponent escape eval exports
isFinite isNaN parseFloat parseInt require setInterval setTimeout unescape
`);

export const jsVariables = words(`
arguments console document global localStorage module self sessionStorage super this window
`);

export const cssTags = words(`
a abbr address article aside audio b blockquote body button canvas caption circle cite clippath code dd
defs del details dfn div dl dt ellipse em feblend fecolormatrix fecomponenttransfer fecomposite
feconvolvematrix fediffuselighting fedisplacementmap feflood fegaussianblur feimage femerge femorphology
feoffset fespecularlighting fetile feturbulence fieldset figcaption figure footer foreignobject form g h1
h2 h3 h4 h5 h6 header hgroup html i iframe image img input ins kbd label legend li line lineargradient
main mark marker mask menu nav object ol optgroup option p path pattern picture polygon polyline q quote
radialgradient rect samp section select source span stop strong summary sup svg switch symbol table tbody
td text textarea textpath tfoot th thead time tr tspan ul use var video
`);

export const cssMedia = words(`
any-hover any-pointer aspect-ratio color color-gamut color-index device-aspect-ratio device-height
device-width display-mode forced-colors grid height hover inverted-colors max-height max-width min-height
min-width monochrome orientation overflow-block overflow-inline pointer prefers-color-scheme
prefers-contrast prefers-reduced-motion prefers-reduced-transparency resolution scan scripting update
width
`);

export const cssPseudoClasses = words(`
active any-link blank checked current default defined dir disabled drop empty enabled first first-child
first-of-type focus focus-visible focus-within fullscreen future has host host-context hover in-range
indeterminate invalid is lang last-child last-of-type left link local-link not nth-child nth-col
nth-last-child nth-last-col nth-last-of-type nth-of-type only-child only-of-type optional out-of-range
past placeholder-shown read-only read-write required right root scope target target-within user-invalid
valid visited where
`);

export const cssPseudoElements = words(`
after backdrop before cue cue-region first-letter first-line grammar-error marker part placeholder
selection slotted spelling-error
`);

export const cssProperties = words(`
accent-color align-content align-items align-self alignment-baseline all anchor-name animation
animation-composition animation-delay animation-direction animation-duration animation-fill-mode
animation-iteration-count animation-name animation-play-state animation-range animation-range-end
animation-range-start animation-timeline animation-timing-function appearance aspect-ratio
backdrop-filter backface-visibility background background-attachment background-blend-mode
background-clip background-color background-image background-origin background-position
background-position-x background-position-y background-repeat background-size baseline-shift block-size
border border-block border-block-color border-block-end border-block-end-color border-block-end-style
border-block-end-width border-block-start border-block-start-color border-block-start-style
border-block-start-width border-block-style border-block-width border-bottom border-bottom-color
border-bottom-left-radius border-bottom-right-radius border-bottom-style border-bottom-width
border-collapse border-color border-end-end-radius border-end-start-radius border-image
border-image-outset border-image-repeat border-image-slice border-image-source border-image-width
border-inline border-inline-color border-inline-end border-inline-end-color border-inline-end-style
border-inline-end-width border-inline-start border-inline-start-color border-inline-start-style
border-inline-start-width border-inline-style border-inline-width border-left border-left-color
border-left-style border-left-width border-radius border-right border-right-color border-right-style
border-right-width border-spacing border-start-end-radius border-start-start-radius border-style
border-top border-top-color border-top-left-radius border-top-right-radius border-top-style
border-top-width border-width bottom box-align box-decoration-break box-direction box-flex box-flex-group
box-lines box-ordinal-group box-orient box-pack box-shadow box-sizing break-after break-before
break-inside caption-side caret-color clear clip clip-path clip-rule color color-interpolation
color-interpolation-filters color-profile color-rendering color-scheme column-count column-fill
column-gap column-rule column-rule-color column-rule-style column-rule-width column-span column-width
columns contain contain-intrinsic-block-size contain-intrinsic-height contain-intrinsic-inline-size
contain-intrinsic-size contain-intrinsic-width container container-name container-type content
content-visibility corner-bottom-left-shape corner-bottom-right-shape corner-shape corner-top-left-shape
corner-top-right-shape counter-increment counter-reset counter-set cue cue-after cue-before cursor cx cy
direction display dominant-baseline empty-cells enable-background field-sizing fill fill-opacity
fill-rule filter flex flex-basis flex-direction flex-flow flex-grow flex-shrink flex-wrap float
flood-color flood-opacity flow font font-display font-family font-feature-settings font-kerning
font-language-override font-optical-sizing font-palette font-size font-size-adjust font-smooth
font-smoothing font-stretch font-style font-synthesis font-synthesis-position font-synthesis-small-caps
font-synthesis-style font-synthesis-weight font-variant font-variant-alternates font-variant-caps
font-variant-east-asian font-variant-emoji font-variant-ligatures font-variant-numeric
font-variant-position font-variation-settings font-weight forced-color-adjust gap
glyph-orientation-horizontal glyph-orientation-vertical grid grid-area grid-auto-columns grid-auto-flow
grid-auto-rows grid-column grid-column-end grid-column-start grid-gap grid-row grid-row-end
grid-row-start grid-template grid-template-areas grid-template-columns grid-template-rows
hanging-punctuation height hyphenate-character hyphenate-limit-chars hyphens icon image-orientation
image-rendering image-resolution ime-mode initial-letter initial-letter-align inline-size inset
inset-area inset-block inset-block-end inset-block-start inset-inline inset-inline-end inset-inline-start
isolation justify-content justify-items justify-self kerning left letter-spacing lighting-color
line-break line-height line-height-step list-style list-style-image list-style-position list-style-type
margin margin-block margin-block-end margin-block-start margin-bottom margin-inline margin-inline-end
margin-inline-start margin-left margin-right margin-top margin-trim marker marker-end marker-mid
marker-start marks mask mask-border mask-border-mode mask-border-outset mask-border-repeat
mask-border-slice mask-border-source mask-border-width mask-clip mask-composite mask-image mask-mode
mask-origin mask-position mask-repeat mask-size mask-type masonry-auto-flow math-depth math-shift
math-style max-block-size max-height max-inline-size max-width min-block-size min-height min-inline-size
min-width mix-blend-mode nav-down nav-index nav-left nav-right nav-up none normal object-fit
object-position offset offset-anchor offset-distance offset-path offset-position offset-rotate opacity
order orphans outline outline-color outline-offset outline-style outline-width overflow overflow-anchor
overflow-block overflow-clip-margin overflow-inline overflow-wrap overflow-x overflow-y overlay
overscroll-behavior overscroll-behavior-block overscroll-behavior-inline overscroll-behavior-x
overscroll-behavior-y padding padding-block padding-block-end padding-block-start padding-bottom
padding-inline padding-inline-end padding-inline-start padding-left padding-right padding-top page
page-break-after page-break-before page-break-inside paint-order pause pause-after pause-before
perspective perspective-origin place-content place-items place-self pointer-events position
position-anchor position-visibility print-color-adjust quotes r resize rest rest-after rest-before right
rotate row-gap ruby-align ruby-position scale scroll-behavior scroll-margin scroll-margin-block
scroll-margin-block-end scroll-margin-block-start scroll-margin-bottom scroll-margin-inline
scroll-margin-inline-end scroll-margin-inline-start scroll-margin-left scroll-margin-right
scroll-margin-top scroll-padding scroll-padding-block scroll-padding-block-end scroll-padding-block-start
scroll-padding-bottom scroll-padding-inline scroll-padding-inline-end scroll-padding-inline-start
scroll-padding-left scroll-padding-right scroll-padding-top scroll-snap-align scroll-snap-stop
scroll-snap-type scroll-timeline scroll-timeline-axis scroll-timeline-name scrollbar-color
scrollbar-gutter scrollbar-width shape-image-threshold shape-margin shape-outside shape-rendering speak
speak-as src stop-color stop-opacity stroke stroke-dasharray stroke-dashoffset stroke-linecap
stroke-linejoin stroke-miterlimit stroke-opacity stroke-width tab-size table-layout text-align
text-align-all text-align-last text-anchor text-combine-upright text-decoration text-decoration-color
text-decoration-line text-decoration-skip text-decoration-skip-ink text-decoration-style
text-decoration-thickness text-emphasis text-emphasis-color text-emphasis-position text-emphasis-style
text-indent text-justify text-orientation text-overflow text-rendering text-shadow text-size-adjust
text-transform text-underline-offset text-underline-position text-wrap text-wrap-mode text-wrap-style
timeline-scope top touch-action transform transform-box transform-origin transform-style transition
transition-behavior transition-delay transition-duration transition-property transition-timing-function
translate unicode-bidi unicode-range user-modify user-select vector-effect vertical-align view-timeline
view-timeline-axis view-timeline-inset view-timeline-name view-transition-name visibility voice-balance
voice-duration voice-family voice-pitch voice-range voice-rate voice-stress voice-volume white-space
white-space-collapse widows width will-change word-break word-spacing word-wrap writing-mode x y z-index
zoom
`);

export const bashKeywords = words(`
case coproc do done elif else esac fi for function if in select then time until while
`);

export const bashLiterals = words(`
false true
`);

export const bashBuiltins = words(`
alias arch autoload b2sum base32 base64 basename bg bind bindkey break builtin bye caller cap cat cd
chcon chdir chgrp chmod chown chroot cksum clone comm command comparguments compcall compctl compdescribe
compfiles compgroups compquote comptags comptry compvalues continue cp csplit cut date dd declare df dir
dircolors dirname dirs disable disown du echo echotc echoti emulate enable env eval exec exit expand
export expr factor fc fg float fmt fold functions getcap getln getopts groups hash head help history
hostid id integer jobs join kill let limit link ln local log logname logout ls mapfile md5sum mkdir
mkfifo mknod mktemp mv nice nl noglob nohup nproc numfmt od paste pathchk pinky popd pr print printenv
printf ptx pushd pushln pwd read readarray readlink readonly realpath rehash return rm rmdir runcon sched
seq set setcap setopt sha1sum sha224sum sha256sum sha384sum sha512sum shift shopt shred shuf sleep sort
source split stat stdbuf stty sudo sum suspend sync tac tail tee test timeout times touch tr trap
truncate tsort tty ttyctl type typeset ulimit umask unalias uname unexpand unfunction unhash uniq unlimit
unlink unset unsetopt uptime users vared vdir wait wc whence where which who whoami yes zcompile zformat
zftp zle zmodload zparseopts zprof zpty zregexparse zsocket zstyle ztcp
`);
