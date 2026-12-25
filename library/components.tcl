package require tjson
package require ttrek-web-cdn 0.1.0
namespace eval ::ttrek::web::components {
    variable root [file normalize [file join [file dirname [info script]] .. .. .. share ttrek-web-components]]
    variable catalogs {}
}

proc ::ttrek::web::components::read_bytes {file} {
    set channel [open $file rb]
    try {read $channel} finally {close $channel}
}

# Catalogs are scoped by directory so two downloaded sites can share an interpreter.
proc ::ttrek::web::components::catalog {} {
    variable root
    variable catalogs
    if {[dict exists $catalogs $root]} {return [dict get $catalogs $root]}
    set manifest [::tjson::json_to_simple [encoding convertfrom utf-8 [read_bytes [file join $root manifest.json]]]]
    set files {}
    dict for {name bundle} [dict get $manifest bundles] {
        foreach file [concat [dict getdef $bundle module {}] [dict get $bundle css]] {
            if {![regexp {^[a-z0-9-]+[.][0-9a-f]{16}[.](css|js)$} $file] || ![file isfile [file join $root $file]]} {
                error "Invalid or missing component asset: $file"
            }
            dict set files $file 1
        }
        foreach family [dict get $bundle collections] {
            if {![dict exists $manifest collections $family]} {error "Missing component collection: $family"}
        }
    }
    dict for {family hash} [dict get $manifest collections] {
        if {![regexp {^[a-z]+$} $family] || ![regexp {^[a-f0-9]{16}$} $hash] ||
            ![file isfile [file join $root collections $family.$hash.json]]} {error "Invalid or missing icon collection: $family"}
    }
    dict set manifest files $files
    dict set catalogs $root $manifest
    return $manifest
}

proc ::ttrek::web::components::with_root {directory script} {
    variable root
    set previous $root
    if {$directory ne {}} {set root $directory}
    try {uplevel 1 $script} finally {set root $previous}
}

proc ::ttrek::web::components::with_version {version script} {
    if {$version ne {} && $version ne [dict get [catalog] version]} {error "Unknown component catalog version: $version"}
    uplevel 1 $script
}

# Write the portable manifest and return only the files needed by this selection.
proc ::ttrek::web::components::export_files {names manifestPath} {
    variable root
    set catalog [catalog]
    set files {}
    set selected {}
    set collections {}
    foreach name $names {
        set bundle [dict get $catalog bundles $name]
        set fields {}
        foreach key {css collections} {
            dict set fields $key [list L [lmap item [dict get $bundle $key] {list S $item}]]
        }
        if {[dict exists $bundle module]} {dict set fields module [list S [dict get $bundle module]]}
        dict set selected $name [list M $fields]
        foreach file [concat [dict getdef $bundle module {}] [dict get $bundle css]] {
            dict set files $file [file join $root $file]
        }
        foreach family [dict get $bundle collections] {
            set hash [dict get $catalog collections $family]
            dict set collections $family [list S $hash]
            set file collections/$family.$hash.json
            dict set files $file [file join $root $file]
        }
    }
    set manifest [list M [dict create version [list S [dict get $catalog version]] bundles [list M $selected] collections [list M $collections]]]
    set stream [open $manifestPath wb]
    try {puts -nonewline $stream [encoding convertto utf-8 [::tjson::typed_to_json $manifest]]} finally {close $stream}
    dict set files manifest.json $manifestPath
    return $files
}

proc ::ttrek::web::components::names {} {
    dict keys [dict get [catalog] bundles]
}

proc ::ttrek::web::components::resolve {name} {
    set manifest [catalog]
    if {![dict exists $manifest bundles $name]} {error "Unknown component bundle: $name"}
    set bundle [dict get $manifest bundles $name]
    set base [::ttrek::web::cdn::component_root]
    set result [dict create css [lmap file [dict get $bundle css] {string cat $base/ $file}]]
    if {[dict exists $bundle module]} {dict set result module $base/[dict get $bundle module]}
    return $result
}

proc ::ttrek::web::components::collections {} {
    dict get [catalog] collections
}

proc ::ttrek::web::components::icon_data {family hash} {
    variable root
    variable iconData
    if {![info exists iconData($family,$hash)]} {
        set path [file join $root collections $family.$hash.json]
        set data [::tjson::json_to_simple [encoding convertfrom utf-8 [read_bytes $path]]]
        set iconData($family,$hash) [dict get $data icons]
    }
    return $iconData($family,$hash)
}

# Only load the small per-family index when the host resolves a URL. Portable
# exports and catalogs built before the index was introduced have only the SVGs.
proc ::ttrek::web::components::icon_names {family hash} {
    variable root
    variable iconNames
    if {![dict getdef [catalog] iconIndex false]} {return [icon_data $family $hash]}
    if {![info exists iconNames($root,$family,$hash)]} {
        set path [file join $root collections $family.$hash.names.json]
        set iconNames($root,$family,$hash) [::tjson::json_to_simple [encoding convertfrom utf-8 [read_bytes $path]]]
    }
    return $iconNames($root,$family,$hash)
}

proc ::ttrek::web::components::icon_entry {name} {
    set slash [string first / $name]
    set family [string range $name 0 $slash-1]
    set key [string range $name $slash+1 end]
    set hashes [collections]
    if {![dict exists $hashes $family] || ![dict exists [icon_names $family [dict get $hashes $family]] $key]} {
        throw {TTREK COMPONENTS NOT_FOUND} "Unknown icon: $name"
    }
    list $family $key [dict get $hashes $family]
}

proc ::ttrek::web::components::icon {name} {
    lassign [icon_entry $name] family key hash
    return [::ttrek::web::cdn::component_root]/[string map {/ --} $name].$hash.svg
}

# Expand the trusted catalog only for publication or repair. The request
# path resolves a single bundle or icon without building this list.
proc ::ttrek::web::components::cdn_files {} {
    set names [dict keys [dict get [catalog] files]]
    dict for {family hash} [collections] {
        set icons [icon_data $family $hash]
        if {[lsort [dict keys $icons]] ne [lsort [dict keys [icon_names $family $hash]]]} {
            error "Stale icon index for $family"
        }
        foreach key [dict keys $icons] {
            set name [string map {/ --} $family/$key].$hash.svg
            if {![regexp {^[a-z]+--[a-z0-9-]+\.[a-f0-9]{16}\.svg$} $name]} {error "Invalid icon filename"}
            lappend names $name
        }
    }
    return [lsort $names]
}

proc ::ttrek::web::components::icon_svg {name} {
    lassign [icon_entry $name] family key hash
    dict get [icon_data $family $hash] $key
}

# Native package templates can include this small macro even when a third-party
# renderer owns their JSON context.
proc ::ttrek::web::components::icon_template {} {
    set macro {{% macro icon_url(name) %}}
    dict for {family hash} [collections] {
        append macro "{% if name.startswith('$family/') %}{{ ttrek_components or '/_ttrek/components' }}/{{ name | replace('/', '--') | urlencode }}.$hash.svg{% endif %}"
    }
    append macro {{% endmacro %}}
}

# Only pages that use the icons variable need its lookup table in their JSON.
proc ::ttrek::web::components::icon_fields {templates fields} {
    if {[dict exists $fields icons] || ![regexp {\micons\M(?!\.jinja)} [dict values $templates]]} {return $fields}
    variable iconUrls
    set hashes [collections]
    set base [::ttrek::web::cdn::component_root]
    if {![info exists iconUrls($base,$hashes)]} {
        set urls {}
        dict for {family hash} $hashes {
            foreach key [dict keys [icon_names $family $hash]] {
                set stem [string map {/ --} $family/$key]
                dict set urls $family/$key [list S $base/$stem.$hash.svg]
            }
        }
        set iconUrls($base,$hashes) [list M $urls]
    }
    dict set fields icons $iconUrls($base,$hashes)
    return $fields
}

proc ::ttrek::web::components::asset {filename} {
    variable root
    if {[regexp {^([a-z]+)--([a-z0-9-]+)\.([a-f0-9]{16})\.svg$} $filename -> family stem hash]} {
        if {[dict getdef [collections] $family {}] eq $hash} {
            set svg [icon_svg $family/[string map {-- /} $stem]]
            return [dict create type image/svg+xml body [encoding convertto utf-8 $svg]]
        }
    }
    if {![dict exists [catalog] files $filename]} {throw {TTREK COMPONENTS NOT_FOUND} "Unknown component asset"}
    set mime [expr {[file extension $filename] eq ".css" ? "text/css" : "application/javascript"}]
    dict create type $mime body [read_bytes [file join $root $filename]]
}

# App layouts support same-origin frames and blob image previews. Native pages
# can use a narrower base policy while sharing the bundle's provider origins.
proc ::ttrek::web::components::browser_policy {page bundles formOrigins} {
    if {"stripe-js" ni $bundles} {return {}}
    set frames {}
    set images {'self' data:}
    set directives {}
    switch -- $page {
        app {lappend frames 'self'; lappend images blob:}
        native {lappend directives {frame-ancestors 'none'}}
        default {error "Unknown page type for browser policy: $page"}
    }
    lappend directives {default-src 'self'} {script-src 'self' https://js.stripe.com https://*.js.stripe.com} \
        {style-src 'self' 'unsafe-inline'} [list frame-src {*}$frames https://*.stripe.com https://*.stripe.network] \
        {connect-src 'self' https://*.stripe.com https://*.stripe.network} \
        [list img-src {*}$images https://*.stripe.com] {base-uri 'none'} [list form-action 'self' {*}$formOrigins]
    return [join $directives {; }]
}

package provide ttrek-web-components 0.1.21
