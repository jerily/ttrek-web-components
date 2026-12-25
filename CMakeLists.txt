cmake_minimum_required(VERSION 3.18)
project(ttrek-web-components VERSION 0.1.21 LANGUAGES NONE)
find_program(NODE_EXECUTABLE node REQUIRED)
find_program(NPM_EXECUTABLE npm REQUIRED)
set(workspace "${CMAKE_CURRENT_BINARY_DIR}/npm-workspace")
set(catalog "${CMAKE_CURRENT_BINARY_DIR}/catalog")

# Stage clean inputs for npm, including on rebuilds after a workspace is removed.
add_custom_target(browser_catalog ALL
    COMMAND "${CMAKE_COMMAND}" -Dworkspace=${workspace} -P "${CMAKE_CURRENT_SOURCE_DIR}/cmake/stage-workspace.cmake"
    COMMAND "${CMAKE_COMMAND}" -E chdir "${workspace}" "${NPM_EXECUTABLE}" ci --include=dev --no-audit --no-fund
    COMMAND "${CMAKE_COMMAND}" -E rm -rf "${catalog}"
    COMMAND "${CMAKE_COMMAND}" -E chdir "${workspace}" "${NODE_EXECUTABLE}" build.mjs "${catalog}"
    VERBATIM)

set(PACKAGE_DIR "lib/ttrek-web-components${PROJECT_VERSION}")
install(FILES pkgIndex.tcl app.json LICENSE README.md bundles.json package.json package-lock.json build.mjs three-guard.mjs DESTINATION "${PACKAGE_DIR}")
install(DIRECTORY library assets docs DESTINATION "${PACKAGE_DIR}" PATTERN "node_modules" EXCLUDE)
set(CATALOG_DIR "share/ttrek-web-components")
install(DIRECTORY "${catalog}/" DESTINATION "${CATALOG_DIR}" PATTERN "manifest.json" EXCLUDE)
install(FILES "${catalog}/manifest.json" DESTINATION "${CATALOG_DIR}")
