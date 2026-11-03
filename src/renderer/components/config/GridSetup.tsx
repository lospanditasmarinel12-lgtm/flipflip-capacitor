import * as React from "react";

import {styled, Theme} from "@mui/material/styles";

import {
  AppBar, Container, Fab, IconButton, Menu, MenuItem, TextField, Toolbar, Tooltip,
  Typography,
} from "@mui/material";

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';

import {SGT} from "../../data/const";
import Scene from "../../data/Scene";
import SceneGrid from "../../data/SceneGrid";
import SceneGridCell from "../../data/SceneGridCell";
import ScenePickerDialog from "../configGroups/ScenePickerDialog";

const Root = styled('div')({
  display: 'flex',
  height: 'var(--app-height, 100vh)',
});

const StyledAppBar = styled(AppBar)(({ theme }) => ({
  zIndex: theme.zIndex.drawer + 1,
  paddingTop: 'var(--safe-area-inset-top, env(safe-area-inset-top, 0px))',
}));

const StyledToolbar = styled(Toolbar)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  whiteSpace: 'nowrap',
  flexWrap: 'nowrap',
  minHeight: 64,
  height: theme.mixins.toolbar.minHeight,
  [theme.breakpoints.down('sm')]: {
    flexWrap: 'wrap',
    rowGap: 2,
    height: 'auto',
  },
}));

const HeaderLeft = styled('div')(({ theme }) => ({
  flexBasis: '13%',
  [theme.breakpoints.down('sm')]: {
    flexBasis: 'auto',
    flexShrink: 0,
  },
}));

const HeaderRight = styled('div')(({ theme }) => ({
  flexBasis: '13%',
  justifyContent: 'flex-end',
  display: 'flex',
  flexShrink: 0,
  [theme.breakpoints.down('sm')]: {
    flexBasis: '100%',
    justifyContent: 'center',
    order: 3,
    width: '100%',
  },
}));

const TitleField = styled('form')({
  margin: 0,
  textAlign: 'center',
  flexGrow: 1,
});

const AppBarSpacer = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  padding: '0 8px',
  minHeight: 'calc(64px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))',
}));

const Content = styled('main')(({ theme }) => ({
  display: 'flex',
  flexGrow: 1,
  flexDirection: 'column',
  backgroundColor: theme.palette.background.default,
}));

const Grid = styled('div')({
  flexGrow: 1,
  display: 'grid',
  height: '100%',
});

const GridCell = styled('div')({
  height: '100%',
  width: '100%',
  display: 'flex',
  position: 'relative',
  justifyContent: 'center',
  alignItems: 'center',
  flexDirection: 'column',
  cursor: 'pointer',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  WebkitTouchCallout: 'none',
  touchAction: 'manipulation',
  overflow: 'hidden',
  textAlign: 'center',
  boxSizing: 'border-box',
  border: '1px solid rgba(128, 128, 128, 0.4)',
});

const DeleteButton = styled(Fab)(({ theme }) => ({
  backgroundColor: theme.palette.error.dark,
  margin: 0,
  top: 'auto',
  right: 20,
  bottom: 20,
  left: 'auto',
  position: 'fixed',
  zIndex: 3,
}));

class GridSetup extends React.Component {
  readonly props: {
    allScenes: Array<Scene>,
    autoEdit: boolean,
    scene: SceneGrid,
    tutorial: string,
    goBack(): void,
    onDelete(grid: SceneGrid): void,
    onGenerate(scene: Scene | SceneGrid, children?: boolean, force?: boolean): void,
    onPlayGrid(grid: SceneGrid): void,
    onTutorial(tutorial: string): void,
    onUpdateGrid(grid: SceneGrid, fn: (grid: SceneGrid) => void): void,
  };

  readonly state = {
    isEditingName: this.props.autoEdit ? this.props.scene.name : null as string,
    isEditing: null as Array<number>,
    height: (this.props.scene.grid && this.props.scene.grid.length > 0 &&
    this.props.scene.grid[0].length ? this.props.scene.grid.length : 1) as number | string,
    width: (this.props.scene.grid && this.props.scene.grid.length > 0 &&
    this.props.scene.grid[0].length > 0 ? this.props.scene.grid[0].length : 1) as number | string,
    menuAnchor: null as any,
    menuCell: null as Array<number>,
    copyTarget: null as Array<number>,
  };

  readonly nameInputRef: React.RefObject<HTMLInputElement> = React.createRef();

  _colors = ["#FF0000",
    "#FFA500",
    "#FFFF00",
    "#008000",
    "#0000FF",
    "#EE82EE",
    "#4B0082",
    "#800000",
    "#FF4500",
    "#7FFF00",
    "#7FFFD4",
    "#8B4513"]

  render() {
    const gridWidth = Number(this.state.width) || 1;
    const gridHeight = Number(this.state.height) || 1;
    const colSize = 100 / gridWidth;
    const rowSize = 100 / gridHeight;
    let gridTemplateColumns = "";
    let gridTemplateRows = "";
    for (let w = 0; w < gridWidth; w++) {
      gridTemplateColumns += colSize.toString() + "% ";
    }
    for (let h = 0; h < gridHeight; h++) {
      gridTemplateRows += rowSize.toString() + "% ";
    }

    let count = 0;
    let colors = Array<Array<string>>();
    for (let r = 0; r < gridHeight; r++) {
      let row = Array<string>();
      for (let c = 0; c < gridWidth; c++) {
        row.push("");
      }
      colors.push(row);
    }
    for (let r = 0; r < this.props.scene.grid.length; r++) {
      for (let c = 0; c < this.props.scene.grid[r].length; c++) {
        const cell = this.props.scene.grid[r][c];
        if (cell.sceneCopy && cell.sceneCopy.length > 0) {
          let color = colors[cell.sceneCopy[0]][cell.sceneCopy[1]];
          if (color == "") {
            color = this._colors[count++];
            colors[cell.sceneCopy[0]][cell.sceneCopy[1]] = color;
          }
          colors[r][c] = color;
        }
      }
    }

    return (
      <Root>

        <StyledAppBar position="absolute"
          sx={this.props.tutorial == SGT.dimensions ? { zIndex: (theme) => theme.zIndex.modal + 1 } : undefined}>
          <StyledToolbar>
            <HeaderLeft>
              <Tooltip disableInteractive title="Back" placement="right-end">
                <IconButton
                  edge="start"
                  color="inherit"
                  aria-label="Back"
                  sx={this.props.tutorial == SGT.dimensions ? { pointerEvents: 'none' } : undefined}
                  onClick={this.goBack.bind(this)}
                  size="large">
                  <ArrowBackIcon />
                </IconButton>
              </Tooltip>
            </HeaderLeft>

            {this.state.isEditingName != null && (
              <TitleField onSubmit={this.endEditingName.bind(this)}>
                <TextField
                  variant="standard"
                  autoFocus
                  fullWidth
                  id="title"
                  value={this.state.isEditingName}
                  margin="none"
                  ref={this.nameInputRef}
                  slotProps={{
                    htmlInput: {
                      sx: {
                        color: (theme) => theme.palette.primary.contrastText,
                        textAlign: 'center',
                        fontSize: (theme) => theme.typography.h4.fontSize,
                      },
                    },
                  }}
                  onBlur={this.endEditingName.bind(this)}
                  onChange={this.onChangeName.bind(this)} />
              </TitleField>
            )}
            {this.state.isEditingName == null && (
              <Typography component="h1" variant="h4" noWrap
                sx={[
                  { textAlign: 'center', flexGrow: 1 },
                  this.props.scene.name.length == 0 && { width: '33%', height: (theme) => theme.spacing(7) },
                  this.props.tutorial == SGT.dimensions && { pointerEvents: 'none' },
                ]}
                onClick={this.beginEditingName.bind(this)}>
                {this.props.scene.name}
              </Typography>
            )}

            <HeaderRight>
              <TextField
                label="Height"
                margin="dense"
                value={this.state.height}
                onChange={this.onHeightInput.bind(this)}
                onBlur={this.blurHeight.bind(this)}
                variant="filled"
                sx={[
                  {
                    '& .MuiInputBase-input': {
                      color: (theme) => `${theme.palette.primary.contrastText} !important`,
                      minWidth: (theme) => theme.spacing(6),
                    },
                    '& .MuiInputLabel-root': {
                      color: (theme) => `${theme.palette.primary.contrastText} !important`,
                      minWidth: (theme) => theme.spacing(6),
                    },
                  },
                  this.props.tutorial == SGT.dimensions && {
                    borderWidth: 2,
                    borderColor: (theme) => theme.palette.secondary.main,
                    borderStyle: 'solid',
                  },
                ]}
                inputProps={{
                  min: 1,
                  max: 5,
                  type: 'number',
                }}/>
              <TextField
                label="Width"
                margin="dense"
                value={this.state.width}
                onChange={this.onWidthInput.bind(this)}
                onBlur={this.blurWidth.bind(this)}
                variant="filled"
                sx={[
                  {
                    '& .MuiInputBase-input': {
                      color: (theme) => `${theme.palette.primary.contrastText} !important`,
                      minWidth: (theme) => theme.spacing(6),
                    },
                    '& .MuiInputLabel-root': {
                      color: (theme) => `${theme.palette.primary.contrastText} !important`,
                      minWidth: (theme) => theme.spacing(6),
                    },
                  },
                  this.props.tutorial == SGT.dimensions && {
                    borderWidth: 2,
                    borderColor: (theme) => theme.palette.secondary.main,
                    borderStyle: 'solid',
                  },
                ]}
                inputProps={{
                  min: 1,
                  max: 5,
                  type: 'number',
                }}/>
              <IconButton
                edge="end"
                color="inherit"
                aria-label="Play"
                sx={this.props.tutorial == SGT.dimensions ? { pointerEvents: 'none' } : undefined}
                onClick={this.onPlayGrid.bind(this)}
                size="large">
                <PlayCircleOutlineIcon fontSize="large"/>
              </IconButton>
            </HeaderRight>
          </StyledToolbar>
        </StyledAppBar>

        <Content>
          <AppBarSpacer />
          <Container maxWidth={false} sx={{ height: '100%', padding: 0 }}>
            <Grid style={{gridTemplateColumns: gridTemplateColumns, gridTemplateRows: gridTemplateRows}}>
              {this.props.scene.grid.map((row, rowIndex) =>
                <React.Fragment key={rowIndex}>
                  {row.map((cell, colIndex) => {
                    let scene = this.props.allScenes.find((s) => s.id == cell.sceneID);
                    let sceneCopy = null;
                    if (cell.sceneCopy && cell.sceneCopy.length > 0) {
                      sceneCopy = this.props.allScenes.find((s) => s.id == this.props.scene.grid[cell.sceneCopy[0]][cell.sceneCopy[1]].sceneID);
                    }
                    const isCopyTarget = this.state.copyTarget != null &&
                      this.state.copyTarget[0] == rowIndex && this.state.copyTarget[1] == colIndex;
                    let cellStyle: any = {};
                    if (colors[rowIndex] != undefined && colors[rowIndex][colIndex] != undefined && colors[rowIndex][colIndex] != "") {
                      cellStyle = {borderStyle: 'solid', borderWidth: 10, borderColor: colors[rowIndex][colIndex]};
                    }
                    if (isCopyTarget) {
                      cellStyle = {...cellStyle, borderStyle: 'dashed', borderWidth: 3, borderColor: '#FFA500'};
                    }
                    return (
                      <GridCell
                        key={colIndex}
                        id={rowIndex + "-" + colIndex}
                        role="button"
                        tabIndex={0}
                        style={cellStyle}
                        onClick={this.onCellClick.bind(this, rowIndex, colIndex)}>
                        {scene ? scene.name : sceneCopy ? "*" + sceneCopy.name + "*" : ""}
                        {sceneCopy && (
                          <Typography variant="caption" sx={{opacity: 0.7}}>
                            {cell.mirror ? "(mirrored)" : "(copy)"}
                          </Typography>
                        )}
                        <IconButton
                          size="small"
                          aria-label={"Cell options " + (rowIndex + 1) + "-" + (colIndex + 1)}
                          sx={{
                            position: 'absolute',
                            top: 2,
                            left: 2,
                            zIndex: 1,
                            p: 0.5,
                            color: 'rgba(255,255,255,0.9)',
                            background: 'rgba(0,0,0,0.35)',
                            '&:hover': {opacity: 1},
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            this.onMenuOpen(e, rowIndex, colIndex);
                          }}>
                          <MoreVertIcon fontSize="small"/>
                        </IconButton>
                        <IconButton
                          size="small"
                          aria-label={"Add scene to " + (rowIndex + 1) + "-" + (colIndex + 1)}
                          sx={{
                            position: 'absolute',
                            top: 2,
                            right: 2,
                            zIndex: 1,
                            p: 0.5,
                            color: 'rgba(255,255,255,0.9)',
                            background: 'rgba(0,0,0,0.35)',
                            opacity: scene ? 0.65 : 1,
                            '&:hover': {opacity: 1},
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            this.setState({isEditing: [rowIndex, colIndex]});
                          }}>
                          <AddIcon fontSize="small"/>
                        </IconButton>
                      </GridCell>
                    );
                  })}
                </React.Fragment>
              )}
            </Grid>
            <Menu
              anchorEl={this.state.menuAnchor}
              open={this.state.menuAnchor != null && this.state.menuCell != null}
              onClose={this.onMenuClose.bind(this)}>
              <MenuItem onClick={this.onMenuChooseScene.bind(this)}>Choose Scene</MenuItem>
              <MenuItem onClick={this.onMenuCopyFrom.bind(this)}>Copy from Cell…</MenuItem>
              {this.state.menuCell != null && this.props.scene.grid[this.state.menuCell[0]][this.state.menuCell[1]].sceneCopy.length > 0 && (
                <MenuItem onClick={this.onMenuToggleMirror.bind(this)}>
                  {this.props.scene.grid[this.state.menuCell[0]][this.state.menuCell[1]].mirror ? "Disable Mirror" : "Enable Mirror"}
                </MenuItem>
              )}
              <MenuItem onClick={this.onMenuClear.bind(this)}>Clear Cell</MenuItem>
            </Menu>
            <ScenePickerDialog
              open={this.state.isEditing != null}
              allScenes={this.props.allScenes}
              value={this.state.isEditing ? this.props.scene.grid[this.state.isEditing[0]][this.state.isEditing[1]].sceneID : -1}
              onlyExtra
              title="Choose Scene"
              getSceneName={this.getSceneName.bind(this)}
              onChange={this.onChooseScene.bind(this)}
              onClose={this.onCloseMenu.bind(this)}
              />
            {this.state.copyTarget != null && (
              <div style={{
                position: 'fixed',
                bottom: 'calc(16px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 4,
                background: 'rgba(0,0,0,0.75)',
                color: '#fff',
                padding: '8px 16px',
                borderRadius: 20,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
              }}>
                Tap a cell to copy from (tap the same cell to cancel)
              </div>
            )}
            <DeleteButton
              onClick={this.props.onDelete.bind(this, this.props.scene)}
              size="small">
              <DeleteIcon sx={{ color: (theme) => theme.palette.error.contrastText }}/>
            </DeleteButton>
          </Container>
        </Content>
      </Root>
    );
  }

  componentDidUpdate() {
    if (this.props.tutorial == SGT.dimensions && this.state.width ==2 && this.state.height == 2) {
      this.props.onTutorial(SGT.dimensions);
      const sceneID = this.props.allScenes[0].id;
      const newGrid = this.props.scene.grid;
      newGrid[0][0].sceneID = sceneID;
      newGrid[0][1].sceneID = sceneID;
      newGrid[1][0].sceneID = sceneID;
      newGrid[1][1].sceneID = sceneID;
      this.changeKey('grid', newGrid);
    } else if (this.props.tutorial == SGT.cells) {
      let height = this.state.height;
      let width = this.state.width;
      let changed = false;
      if (this.props.scene.grid.length != height) {
        height = this.props.scene.grid.length;
        this.setState({height: height});
        changed = true;
      }
      if (this.props.scene.grid[0].length != width) {
        width = this.props.scene.grid[0].length;
        this.setState({width: width});
        changed = true;
      }
      if (changed && width == 2 && height == 2) {
        this.props.onTutorial(SGT.dimensions);
        const sceneID = this.props.allScenes[0].id;
        const newGrid = this.props.scene.grid;
        newGrid[0][0].sceneID = sceneID;
        newGrid[0][1].sceneID = sceneID;
        newGrid[1][0].sceneID = sceneID;
        newGrid[1][1].sceneID = sceneID;
        this.changeKey('grid', newGrid);
      }
    }
  }

  onChooseScene(sceneID: number) {
    const row = this.state.isEditing[0];
    const col = this.state.isEditing[1];
    let newGrid = this.props.scene.grid;
    newGrid[row][col].sceneID = sceneID;
    newGrid[row][col].sceneCopy = [];
    newGrid[row][col].mirror = false;
    if (sceneID == -1) {
      newGrid = newGrid.map((r) => r.map((c) => {
        if (c.sceneCopy && c.sceneCopy[0] === row && c.sceneCopy[1] === col) {
          c.sceneCopy = []
          c.mirror = false;
        }
        return c;
      }));
    }
    this.changeKey('grid', newGrid);
    this.onCloseMenu();
  }

  onCloseMenu() {
    this.setState({isEditing: null});
  }

  getNewGrid(height: number, width: number) {
    let grid = this.props.scene.grid;

    // Adjust height
    if (grid.length > height) {
      grid.splice(height, grid.length - height);
    } else if (grid.length < height) {
      const newRow = Array<SceneGridCell>(width);
      for (let c = 0; c < newRow.length; c++) {
        newRow[c] = new SceneGridCell();
      }
      grid.push(newRow);
    }
    // Adjust width
    for (let row of grid) {
      if (row.length > width) {
        row.splice(width, row.length - width);
      } else if (row.length < width) {
        while (row.length < width) {
          row.push(new SceneGridCell());
        }
      }
    }

    for (let row of grid) {
      for (let cell of row) {
        if (cell.sceneCopy.length > 0 && (cell.sceneCopy[0] > height - 1 || cell.sceneCopy[1] > width - 1)) {
          cell.sceneCopy = [];
          cell.mirror = false;
        }
      }
    }
    return grid;
  }

  onUpdateHeight(height: number) {
    const width = typeof this.state.width === 'number' ? this.state.width :
      (this.props.scene.grid && this.props.scene.grid[0] ? this.props.scene.grid[0].length : 1);
    const grid = this.getNewGrid(height, width);
    this.changeKey('grid', grid);
    this.setState({height: height});
  }

  onUpdateWidth(width: number) {
    const height = typeof this.state.height === 'number' ? this.state.height :
      (this.props.scene.grid ? this.props.scene.grid.length : 1);
    const grid = this.getNewGrid(height, width);
    this.changeKey('grid', grid);
    this.setState({width: width});
  }

  onHeightInput(e: MouseEvent) {
    const input = (e.target as HTMLInputElement);
    this.setState({height: input.value});
    const parsed = Number(input.value);
    if (input.value !== '' && parsed >= 1) {
      this.onUpdateHeight(parsed);
    }
  }

  blurHeight(e: MouseEvent) {
    const min = (e.currentTarget as any).min ? Number((e.currentTarget as any).min) : 1;
    const max = (e.currentTarget as any).max ? Number((e.currentTarget as any).max) : null;
    const value = Number(this.state.height);
    if (isNaN(value) || value < min) {
      this.onUpdateHeight(min);
    } else if (max != null && value > max) {
      this.onUpdateHeight(max);
    }
  }

  onWidthInput(e: MouseEvent) {
    const input = (e.target as HTMLInputElement);
    this.setState({width: input.value});
    const parsed = Number(input.value);
    if (input.value !== '' && parsed >= 1) {
      this.onUpdateWidth(parsed);
    }
  }

  blurWidth(e: MouseEvent) {
    const min = (e.currentTarget as any).min ? Number((e.currentTarget as any).min) : 1;
    const max = (e.currentTarget as any).max ? Number((e.currentTarget as any).max) : null;
    const value = Number(this.state.width);
    if (isNaN(value) || value < min) {
      this.onUpdateWidth(min);
    } else if (max != null && value > max) {
      this.onUpdateWidth(max);
    }
  }

  onCellClick(rowIndex: number, colIndex: number) {
    if (this.state.copyTarget != null) {
      const target = this.state.copyTarget;
      this.setState({copyTarget: null});
      this.applyCopy(target, [rowIndex, colIndex]);
      return;
    }
    this.setState({isEditing: [rowIndex, colIndex]});
  }

  applyCopy(target: Array<number>, source: Array<number>) {
    if (target[0] == source[0] && target[1] == source[1]) return;
    const sourceCell = this.props.scene.grid[source[0]][source[1]];
    if (sourceCell.sceneID == -1 && (!sourceCell.sceneCopy || sourceCell.sceneCopy.length == 0)) {
      // Cannot copy from an empty cell.
      return;
    }
    const newGrid = this.props.scene.grid;
    newGrid[target[0]][target[1]].sceneID = -1;
    if (sourceCell.sceneCopy && sourceCell.sceneCopy.length > 0) {
      newGrid[target[0]][target[1]].sceneCopy = Array.from(sourceCell.sceneCopy);
    } else {
      newGrid[target[0]][target[1]].sceneCopy = [source[0], source[1]];
    }
    newGrid[target[0]][target[1]].mirror = false;
    this.changeKey('grid', newGrid);
  }

  onMenuOpen(e: React.MouseEvent, rowIndex: number, colIndex: number) {
    this.setState({menuAnchor: e.currentTarget, menuCell: [rowIndex, colIndex]});
  }

  onMenuClose() {
    this.setState({menuAnchor: null, menuCell: null});
  }

  onMenuChooseScene() {
    const cell = this.state.menuCell;
    this.onMenuClose();
    if (cell) this.setState({isEditing: [cell[0], cell[1]]});
  }

  onMenuCopyFrom() {
    const cell = this.state.menuCell;
    this.onMenuClose();
    if (cell) this.setState({copyTarget: [cell[0], cell[1]]});
  }

  onMenuToggleMirror() {
    const cell = this.state.menuCell;
    this.onMenuClose();
    if (cell) {
      const newGrid = this.props.scene.grid;
      newGrid[cell[0]][cell[1]].mirror = !newGrid[cell[0]][cell[1]].mirror;
      this.changeKey('grid', newGrid);
    }
  }

  onMenuClear() {
    const cell = this.state.menuCell;
    this.onMenuClose();
    if (cell) {
      const newGrid = this.props.scene.grid;
      newGrid[cell[0]][cell[1]].sceneID = -1;
      newGrid[cell[0]][cell[1]].sceneCopy = [];
      newGrid[cell[0]][cell[1]].mirror = false;
      // Clear any cells that were copies of the cleared cell.
      for (const row of newGrid) {
        for (const c of row) {
          if (c.sceneCopy && c.sceneCopy[0] === cell[0] && c.sceneCopy[1] === cell[1]) {
            c.sceneCopy = [];
            c.mirror = false;
          }
        }
      }
      this.changeKey('grid', newGrid);
    }
  }

  beginEditingName() {
    this.setState({isEditingName: this.props.scene.name});
  }

  endEditingName(e: Event) {
    e.preventDefault();
    this.changeKey('name', this.state.isEditingName);
    this.setState({isEditingName: null});
  }

  onChangeName(e: React.FormEvent<HTMLInputElement>) {
    this.setState({isEditingName:  e.currentTarget.value});
  }

  changeKey(key: string, value: any) {
    this.update((s) => s[key] = value);
  }

  update(fn: (scene: any) => void) {
    this.props.onUpdateGrid(this.props.scene, fn);
  }

  goBack() {
    this.props.goBack();
  }

  onPlayGrid() {
    // Regenerate scene(s) before playback
    this.props.onGenerate(this.props.scene);
    this.props.onPlayGrid(this.props.scene);
  }

  getSceneName(id: string): string {
    if (id === "-1") return "~~EMPTY~~";
    const scene = this.props.allScenes.find((s) => s.id.toString() === id)
    return scene ? scene.name : "~~EMPTY~~";
  }
}

(GridSetup as any).displayName="GridSetup";
export default GridSetup;
