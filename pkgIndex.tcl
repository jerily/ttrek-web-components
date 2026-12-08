if {![package vsatisfies [package provide Tcl] 9.1-10]} {return}
package ifneeded ttrek-web-components 0.1.10 [list source [file join $dir library components.tcl]]
package ifneeded ttrek-web-components::manifest 0.1.10 [list apply {{dir} {
    package require ttrek-web-core 0.2.17
    ::ttrek::web::core::register ttrek-web-components $dir
    package provide ttrek-web-components::manifest 0.1.10
}} $dir]
