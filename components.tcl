package require tjson
namespace eval ::ttrek::web::components {
    variable releases [file join [file dirname [file normalize [info script]]] releases]
    variable current 0.1.0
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
        foreach file [list [dict get $bundle module] {*}[dict get $bundle css]] {dict set files $file 1}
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
    return [dict create module $base/[dict get $bundle module] css [lmap file [dict get $bundle css] {string cat $base/ $file}]]
}

proc ::ttrek::web::components::asset {filename} {
    variable releases
    variable current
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

package provide ttrek-web-components 0.1.0
