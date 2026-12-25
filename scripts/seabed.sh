#!/bin/sh
# Build the static offline terrain tile with GDAL 3. This step is independent of forecast updates.
set -eu
tmp=$(mktemp -d)
src=${1:-$tmp/source.tif}
if [ ! -f "$src" ]; then
 curl -fLsS https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NCEI_ninth_Topobathy_2014_8483/MA_NH_ME/ncei19_n42x75_w070x75_2021v1.tif -o "$src"
fi
gdalinfo "$src" | grep 'Topography-Bathymetry; NAVD88'
gdalwarp -q -t_srs EPSG:3857 -te_srs EPSG:4326 -te -70.75 42.5 -70.5 42.75 -ts 1024 1392 -r average -ovr NONE "$src" "$tmp/avg.tif"
# Grayscale encodes 2*(metres NAVD88 + 100). 255 is reserved for no data.
gdal_translate -q -of PNG -ot Byte -scale -100 27 0 254 -a_nodata 255 "$tmp/avg.tif" public/relief.png
