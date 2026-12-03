package require tjson
namespace eval ::ttrek::web::components {
    variable releases [file join [file dirname [file normalize [info script]]] releases]
    variable current 0.1.1
    variable catalogs {}
}

proc ::ttrek::web::components::read_bytes {file} {
    set channel [open $file rb]
    try {read $channel} finally {close $channel}
}

# Releases ship their earlier catalogs so a pinned app can keep its original bytes.
proc ::ttrek::web::components::catalog {version} {
    variable catalogs
    variable releases
    if {[dict exists $catalogs $version]} {return [dict get $catalogs $version]}
    if {![regexp {^[0-9]+\.[0-9]+\.[0-9]+$} $version] || ![file isfile [file join $releases $version manifest.json]]} {
        error "Unknown component catalog version: $version"
    }
    set manifest [::tjson::json_to_simple [encoding convertfrom utf-8 [read_bytes [file join $releases $version manifest.json]]]]
    set files {}
    dict for {name bundle} [dict get $manifest bundles] {
        foreach file [concat [dict getdef $bundle module {}] [dict get $bundle css]] {dict set files $file 1}
    }
    foreach file [dict values [dict get $manifest legacy]] {dict set files $file 1}
    dict set manifest files $files
    dict set catalogs $version $manifest
    return $manifest
}

proc ::ttrek::web::components::with_version {version script} {
    variable current
    if {$version eq {}} {return [uplevel 1 $script]}
    catalog $version
    set previous $current
    set current $version
    try {uplevel 1 $script} finally {set current $previous}
}

proc ::ttrek::web::components::names {} {
    variable current
    dict keys [dict get [catalog $current] bundles]
}

proc ::ttrek::web::components::resolve {name} {
    variable current
    set manifest [catalog $current]
    if {![dict exists $manifest bundles $name]} {error "Unknown component bundle: $name"}
    set bundle [dict get $manifest bundles $name]
    set base /_ttrek/components
    set result [dict create css [lmap file [dict get $bundle css] {string cat $base/ $file}]]
    if {[dict exists $bundle module]} {dict set result module $base/[dict get $bundle module]}
    return $result
}

# Older app pins predate icon support. Use the first icon collection for their
# native mounts and legacy URLs while keeping their original bundle selection.
proc ::ttrek::web::components::collections {} {
    variable current
    set manifest [catalog $current]
    if {![dict exists $manifest collections]} {set manifest [catalog 0.1.1]}
    dict get $manifest collections
}

proc ::ttrek::web::components::icon_data {family hash} {
    variable releases
    variable iconData
    if {![info exists iconData($family,$hash)]} {
        set path [file join [file dirname $releases] collections $family.$hash.json]
        set data [::tjson::json_to_simple [encoding convertfrom utf-8 [read_bytes $path]]]
        set iconData($family,$hash) [dict get $data icons]
    }
    return $iconData($family,$hash)
}

proc ::ttrek::web::components::icon_entry {name} {
    set slash [string first / $name]
    set family [string range $name 0 $slash-1]
    set key [string range $name $slash+1 end]
    set hashes [collections]
    if {![dict exists $hashes $family] || ![dict exists [icon_data $family [dict get $hashes $family]] $key]} {
        throw {TTREK COMPONENTS NOT_FOUND} "Unknown icon: $name"
    }
    list $family $key [dict get $hashes $family]
}

proc ::ttrek::web::components::icon {name} {
    lassign [icon_entry $name] family key hash
    return /_ttrek/components/[string map {/ --} $name].$hash.svg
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
        append macro "{% if name.startswith('$family/') %}/_ttrek/components/{{ name | replace('/', '--') | urlencode }}.$hash.svg{% endif %}"
    }
    append macro {{% endmacro %}}
}

# Only pages that use the icons variable need its lookup table in their JSON.
proc ::ttrek::web::components::icon_fields {templates fields} {
    if {[dict exists $fields icons] || ![regexp {\micons\M(?!\.jinja)} [dict values $templates]]} {return $fields}
    variable iconUrls
    set hashes [collections]
    if {![info exists iconUrls($hashes)]} {
        set urls {}
        dict for {family hash} $hashes {
            dict for {key svg} [icon_data $family $hash] {
                set stem [string map {/ --} $family/$key]
                dict set urls $family/$key [list S /_ttrek/components/$stem.$hash.svg]
            }
        }
        set iconUrls($hashes) [list M $urls]
    }
    dict set fields icons $iconUrls($hashes)
    return $fields
}

proc ::ttrek::web::components::asset {filename} {
    variable releases
    variable current
    if {[regexp {^([a-z]+)--([a-z0-9-]+)\.([a-f0-9]{16})\.svg$} $filename -> family stem hash]} {
        if {[dict getdef [collections] $family {}] eq $hash} {
            set svg [icon_svg $family/[string map {-- /} $stem]]
            return [dict create type image/svg+xml body [encoding convertto utf-8 $svg]]
        }
    }
    if {![dict exists [catalog $current] files $filename]} {throw {TTREK COMPONENTS NOT_FOUND} "Unknown component asset"}
    set mime [expr {[file extension $filename] eq ".css" ? "text/css" : "application/javascript"}]
    dict create type $mime body [read_bytes [file join $releases $current $filename]]
}

proc ::ttrek::web::components::legacy {filename} {
    variable current
    set manifest [catalog $current]
    if {![dict exists $manifest legacy $filename]} {throw {TTREK COMPONENTS NOT_FOUND} "Unknown legacy component asset"}
    set result [asset [dict get $manifest legacy $filename]]
    if {[file extension $filename] eq ".js"} {dict set result type text/javascript}
    return $result
}

package provide ttrek-web-components 0.1.1
